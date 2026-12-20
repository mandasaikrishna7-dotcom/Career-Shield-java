package com.careershield;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.careershield.entity.Application;
import com.careershield.entity.Resume;
import com.careershield.entity.ResumeFile;
import com.careershield.entity.StudentProfile;
import com.careershield.entity.User;
import com.careershield.repository.ApplicationRepository;
import com.careershield.repository.RecruiterProfileRepository;
import com.careershield.repository.ResumeFileRepository;
import com.careershield.repository.ResumeRepository;
import com.careershield.repository.StudentProfileRepository;
import com.careershield.repository.UserRepository;
import java.io.ByteArrayOutputStream;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class ResumeStorageAndPortalAuditTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private StudentProfileRepository studentProfileRepository;

    @Autowired
    private RecruiterProfileRepository recruiterProfileRepository;

    @Autowired
    private ResumeRepository resumeRepository;

    @Autowired
    private ResumeFileRepository resumeFileRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Test
    void resumeUploadStoresBinaryAndEnforcesOwnershipAndRecruiterAuthorization() throws Exception {
        var studentAuth = user("student@careershield.ai").roles("STUDENT");
        var otherStudentAuth = user("ethan.nair@university.edu").roles("STUDENT");
        var elenaAuth = user("recruiter@apexcloud.com").roles("RECRUITER");
        var marcusAuth = user("talent@finpulse.com").roles("RECRUITER");

        byte[] pdfBytes = createSamplePdfBytes(
            "Aarav Sharma\nEmail: student@careershield.ai\nSkills: Java, Spring Boot, MySQL, Docker, REST APIs\n" +
            "Education: B.S. Computer Science Stanford University\nExperience: Software Intern"
        );
        MockMultipartFile upload = new MockMultipartFile(
            "file", "aarav_original.pdf", "application/pdf", pdfBytes
        );

        mockMvc.perform(multipart("/student/resume")
                .file(upload)
                .param("targetRole", "Full Stack Developer")
                .with(studentAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection());

        User studentUser = userRepository.findByEmailIgnoreCase("student@careershield.ai").orElseThrow();
        StudentProfile aarav = studentProfileRepository.findByUserId(studentUser.getId()).orElseThrow();
        List<Resume> resumes = resumeRepository.findByStudentProfileIdOrderByCreatedAtDesc(aarav.getId());
        Resume uploaded = resumes.stream()
            .filter(r -> "aarav_original.pdf".equals(r.getFileName()))
            .findFirst()
            .orElseThrow();

        ResumeFile stored = resumeFileRepository.findByResumeId(uploaded.getId()).orElseThrow();
        assertThat(stored.getId()).isEqualTo(uploaded.getId());
        assertThat(stored.getFileExtension()).isEqualTo("pdf");
        assertThat(stored.getFileSizeBytes()).isEqualTo(pdfBytes.length);
        assertThat(stored.getFileData()).isEqualTo(pdfBytes);

        // Owner can download and view inline
        mockMvc.perform(get("/student/resume/{id}/download", uploaded.getId()).with(studentAuth))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Disposition", Matchers.containsString("attachment")))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(content().bytes(pdfBytes));

        mockMvc.perform(get("/student/resume/{id}/download", uploaded.getId()).param("inline", "true").with(studentAuth))
            .andExpect(status().isOk())
            .andExpect(header().string("Content-Disposition", Matchers.containsString("inline")))
            .andExpect(content().bytes(pdfBytes));

        // Different student is strictly forbidden (403)
        mockMvc.perform(get("/student/resume/{id}/download", uploaded.getId()).with(otherStudentAuth))
            .andExpect(status().isForbidden());

        // Missing file for seeded resume returns 404 cleanly
        Resume seededNoBinary = resumes.stream()
            .filter(r -> "Aarav_Sharma_FullStack_Resume.pdf".equals(r.getFileName()))
            .findFirst()
            .orElseThrow();
        mockMvc.perform(get("/student/resume/{id}/download", seededNoBinary.getId()).with(studentAuth))
            .andExpect(status().isNotFound());

        // Recruiter who owns a job Aarav applied to (Elena / ApexCloud) can view dossier & download candidate resume
        User elenaUser = userRepository.findByEmailIgnoreCase("recruiter@apexcloud.com").orElseThrow();
        var elena = recruiterProfileRepository.findByUserId(elenaUser.getId()).orElseThrow();
        Application elenaApp = applicationRepository.findByJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(elena.getId())
            .stream()
            .filter(a -> a.getStudent().getId().equals(aarav.getId()))
            .findFirst()
            .orElseThrow();

        mockMvc.perform(get("/recruiter/applicants/{id}", elenaApp.getId()).with(elenaAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("aarav_original.pdf")))
            .andExpect(content().string(Matchers.containsString("Stanford University")));

        mockMvc.perform(get("/recruiter/applicants/{id}/resume/download", elenaApp.getId())
                .param("resumeId", uploaded.getId())
                .with(elenaAuth))
            .andExpect(status().isOk())
            .andExpect(content().bytes(pdfBytes));

        // Another recruiter who does NOT own that application is blocked (403)
        mockMvc.perform(get("/recruiter/applicants/{id}/resume/download", elenaApp.getId())
                .param("resumeId", uploaded.getId())
                .with(marcusAuth))
            .andExpect(status().isForbidden());

        // Owner can delete uploaded resume cleanly
        mockMvc.perform(post("/student/resume/{id}/delete", uploaded.getId())
                .with(studentAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/resume"));

        assertThat(resumeFileRepository.findByResumeId(uploaded.getId())).isEmpty();
    }

    @Test
    void portalFiltersSettingsAndApplicationWithdrawalWorkEndToEnd() throws Exception {
        var studentAuth = user("student@careershield.ai").roles("STUDENT");
        var recruiterAuth = user("recruiter@apexcloud.com").roles("RECRUITER");
        var adminAuth = user("admin@careershield.ai").roles("ADMIN");

        // Student extended settings save major, phone, location, portfolioUrl
        mockMvc.perform(post("/settings/student")
                .with(studentAuth)
                .with(csrf())
                .param("fullName", "Aarav Sharma")
                .param("headline", "Full Stack Engineer")
                .param("phone", "+1-555-0142")
                .param("location", "San Jose, CA")
                .param("university", "Stanford University")
                .param("degree", "Bachelor of Science")
                .param("major", "Distributed Systems")
                .param("graduationYear", "2026")
                .param("gpa", "3.90")
                .param("targetRole", "Full Stack Developer")
                .param("technicalSkillsCsv", "Java, Spring Boot, MySQL")
                .param("softSkillsCsv", "Leadership")
                .param("certificationsCsv", "AWS Practitioner")
                .param("portfolioUrl", "https://aarav.dev"))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/settings"));

        mockMvc.perform(get("/student/settings").with(studentAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("Distributed Systems")))
            .andExpect(content().string(Matchers.containsString("https://aarav.dev")));

        // Student withdraws UNDER_REVIEW application
        User studentUser = userRepository.findByEmailIgnoreCase("student@careershield.ai").orElseThrow();
        StudentProfile aarav = studentProfileRepository.findByUserId(studentUser.getId()).orElseThrow();
        Application underReview = applicationRepository.findByStudentIdOrderByAppliedAtDesc(aarav.getId())
            .stream()
            .filter(a -> a.getStatus().name().equals("UNDER_REVIEW"))
            .findFirst()
            .orElseThrow();

        mockMvc.perform(post("/student/applications/{id}/withdraw", underReview.getId())
                .with(studentAuth)
                .with(csrf()))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/student/applications"));
        assertThat(applicationRepository.findById(underReview.getId())).isEmpty();

        // Recruiter status filter & company size/description settings
        mockMvc.perform(get("/recruiter/applicants").param("status", "SHORTLISTED").with(recruiterAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("SHORTLISTED")));

        mockMvc.perform(post("/settings/recruiter")
                .with(recruiterAuth)
                .with(csrf())
                .param("fullName", "Elena Vance")
                .param("jobTitle", "VP Talent")
                .param("phone", "+1-555-0199")
                .param("companyName", "ApexCloud Systems")
                .param("industry", "Cloud Infrastructure")
                .param("location", "San Francisco, CA")
                .param("size", "500-1000")
                .param("description", "Cloud-native telemetry engineering."))
            .andExpect(status().is3xxRedirection())
            .andExpect(redirectedUrl("/recruiter/settings"));

        // Admin role + keyword filters
        mockMvc.perform(get("/admin/users").param("role", "STUDENT").param("q", "aarav").with(adminAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("student@careershield.ai")));

        mockMvc.perform(get("/admin/jobs").param("status", "ACTIVE").param("q", "ApexCloud").with(adminAuth))
            .andExpect(status().isOk())
            .andExpect(content().string(Matchers.containsString("ApexCloud Systems")));
    }

    private byte[] createSamplePdfBytes(String text) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                cs.newLineAtOffset(50, 720);
                for (String line : text.split("\n")) {
                    cs.showText(line);
                    cs.newLineAtOffset(0, -16);
                }
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
