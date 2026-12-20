package com.careershield.controller;

import com.careershield.entity.*;
import com.careershield.repository.JobRepository;
import com.careershield.service.RecruiterService;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/recruiter")
public class RecruiterController {

    private final RecruiterService recruiterService;
    private final JobRepository jobRepository;

    public RecruiterController(RecruiterService recruiterService, JobRepository jobRepository) {
        this.recruiterService = recruiterService;
        this.jobRepository = jobRepository;
    }

    @GetMapping("/dashboard")
    public String dashboard(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        List<Job> jobs = recruiterService.getJobsForRecruiter(recruiter.getId());
        Map<String, Long> appCounts = recruiterService.getApplicationCounts(jobs);
        List<Application> applicants = recruiterService.getApplicants(recruiter.getId(), null);

        long activeJobsCount = jobs.stream().filter(j -> j.getStatus() == JobStatus.ACTIVE).count();
        long shortlistedCount = applicants.stream()
            .filter(a -> a.getStatus() == ApplicationStatus.SHORTLISTED || a.getStatus() == ApplicationStatus.INTERVIEW_SCHEDULED)
            .count();

        model.addAttribute("recruiter", recruiter);
        model.addAttribute("jobs", jobs);
        model.addAttribute("appCounts", appCounts);
        model.addAttribute("topApplicants", applicants.stream().limit(4).toList());
        model.addAttribute("totalJobs", jobs.size());
        model.addAttribute("activeJobsCount", activeJobsCount);
        model.addAttribute("totalApplicants", applicants.size());
        model.addAttribute("shortlistedCount", shortlistedCount);
        return "recruiter/dashboard";
    }

    @GetMapping("/jobs/new")
    public String newJobForm(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        model.addAttribute("recruiter", recruiter);
        model.addAttribute("editMode", false);
        model.addAttribute("job", new Job());
        model.addAttribute("requiredSkillsCsv", "Java, Spring Boot, PostgreSQL, REST APIs");
        model.addAttribute("optionalSkillsCsv", "Docker, AWS");
        return "recruiter/job-form";
    }

    @GetMapping("/jobs/{id}/edit")
    public String editJobForm(@ModelAttribute(name = "currentUser", binding = false) User user,
                              @PathVariable String id,
                              Model model) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        Job job = jobRepository.findWithDetailsById(id)
            .orElseThrow(() -> new IllegalArgumentException("Job not found"));
        if (!job.getRecruiter().getId().equals(recruiter.getId())) {
            return "redirect:/403?required=RECRUITER";
        }
        String reqCsv = job.getSkills().stream()
            .filter(s -> s.getRequirementType() == SkillRequirementType.REQUIRED)
            .map(JobSkill::getSkillName)
            .collect(Collectors.joining(", "));
        String optCsv = job.getSkills().stream()
            .filter(s -> s.getRequirementType() == SkillRequirementType.OPTIONAL)
            .map(JobSkill::getSkillName)
            .collect(Collectors.joining(", "));

        model.addAttribute("recruiter", recruiter);
        model.addAttribute("editMode", true);
        model.addAttribute("activeNav", "dashboard");
        model.addAttribute("job", job);
        model.addAttribute("requiredSkillsCsv", reqCsv);
        model.addAttribute("optionalSkillsCsv", optCsv);
        return "recruiter/job-form";
    }

    @PostMapping("/jobs/save")
    public String saveJob(@ModelAttribute(name = "currentUser", binding = false) User user,
                          @RequestParam(required = false) String existingJobId,
                          @RequestParam String title,
                          @RequestParam String description,
                          @RequestParam String location,
                          @RequestParam(defaultValue = "Hybrid") String workMode,
                          @RequestParam(defaultValue = "Full-time") String employmentType,
                          @RequestParam(defaultValue = "Entry Level") String experienceLevel,
                          @RequestParam(defaultValue = "Bachelor's") String minEducation,
                          @RequestParam(defaultValue = "0") double minExperienceYrs,
                          @RequestParam(required = false) Integer salaryMin,
                          @RequestParam(required = false) Integer salaryMax,
                          @RequestParam(defaultValue = "ACTIVE") JobStatus status,
                          @RequestParam(required = false) String requiredSkillsCsv,
                          @RequestParam(required = false) String optionalSkillsCsv,
                          RedirectAttributes redirectAttributes) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        try {
            recruiterService.createOrUpdateJob(
                recruiter, existingJobId, title, description, location, workMode,
                employmentType, experienceLevel, minEducation, minExperienceYrs,
                salaryMin, salaryMax, status, requiredSkillsCsv, optionalSkillsCsv
            );
            redirectAttributes.addFlashAttribute("successMessage",
                (existingJobId != null && !existingJobId.isBlank()) ? "Job posting updated." : "New job published.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/recruiter/dashboard";
    }

    @PostMapping("/jobs/{id}/delete")
    public String deleteJob(@ModelAttribute(name = "currentUser", binding = false) User user,
                            @PathVariable String id,
                            RedirectAttributes redirectAttributes) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        try {
            recruiterService.deleteJob(recruiter, id);
            redirectAttributes.addFlashAttribute("successMessage", "Job posting deleted.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/recruiter/dashboard";
    }

    @GetMapping("/applicants")
    public String applicantsPage(@ModelAttribute(name = "currentUser", binding = false) User user,
                                 @RequestParam(required = false) String jobId,
                                 @RequestParam(required = false) String status,
                                 Model model) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        List<Job> jobs = recruiterService.getJobsForRecruiter(recruiter.getId());
        ApplicationStatus statusFilter = null;
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            try {
                statusFilter = ApplicationStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                statusFilter = null;
            }
        }
        List<Application> applicants = recruiterService.getApplicants(recruiter.getId(), jobId, statusFilter);

        model.addAttribute("recruiter", recruiter);
        model.addAttribute("jobs", jobs);
        model.addAttribute("selectedJobId", jobId == null ? "" : jobId);
        model.addAttribute("selectedStatus", statusFilter != null ? statusFilter.name() : "ALL");
        model.addAttribute("applicants", applicants);
        model.addAttribute("allStatuses", ApplicationStatus.values());
        return "recruiter/applicants";
    }

    @GetMapping("/applicants/{id}")
    public String applicantDetail(@ModelAttribute(name = "currentUser", binding = false) User user,
                                  @PathVariable String id,
                                  Model model) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        try {
            Application app = recruiterService.getApplicantApplication(recruiter, id);
            List<Resume> resumes = recruiterService.getCandidateResumes(app.getStudent().getId());
            Set<String> storedFileIds = recruiterService.getStoredResumeFileIds(resumes);
            Resume latestResume = resumes.isEmpty() ? null : resumes.get(0);

            model.addAttribute("recruiter", recruiter);
            model.addAttribute("app", app);
            model.addAttribute("student", app.getStudent());
            model.addAttribute("resumes", resumes);
            model.addAttribute("latestResume", latestResume);
            model.addAttribute("storedFileIds", storedFileIds);
            model.addAttribute("allStatuses", ApplicationStatus.values());
            return "recruiter/applicant-detail";
        } catch (SecurityException ex) {
            return "redirect:/403?required=RECRUITER";
        }
    }

    @GetMapping("/applicants/{id}/resume/download")
    public ResponseEntity<byte[]> downloadCandidateResume(@ModelAttribute(name = "currentUser", binding = false) User user,
                                                          @PathVariable String id,
                                                          @RequestParam(required = false) String resumeId,
                                                          @RequestParam(defaultValue = "false") boolean inline) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        try {
            Optional<ResumeFile> fileOpt = recruiterService.getCandidateResumeFile(recruiter, id, resumeId);
            if (fileOpt.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
            }
            ResumeFile rf = fileOpt.get();
            MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;
            try {
                if (rf.getMimeType() != null && !rf.getMimeType().isBlank()) {
                    mediaType = MediaType.parseMediaType(rf.getMimeType());
                }
            } catch (IllegalArgumentException ignored) {
                mediaType = MediaType.APPLICATION_OCTET_STREAM;
            }
            boolean allowInline = inline && MediaType.APPLICATION_PDF.equalsTypeAndSubtype(mediaType);
            ContentDisposition disposition = (allowInline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(rf.getFileName().replaceAll("[\\\\/\\r\\n\"]+", "_"))
                .build();
            return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(rf.getFileData());
        } catch (SecurityException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
    }

    @PostMapping("/applicants/{id}/status")
    public String updateApplicantStatus(@ModelAttribute(name = "currentUser", binding = false) User user,
                                        @PathVariable String id,
                                        @RequestParam ApplicationStatus status,
                                        @RequestParam(required = false) String recruiterNotes,
                                        @RequestParam(required = false) String selectedJobId,
                                        @RequestParam(defaultValue = "false") boolean redirectToDetail,
                                        RedirectAttributes redirectAttributes) {
        RecruiterProfile recruiter = recruiterService.getRecruiterProfile(user);
        try {
            recruiterService.updateApplicantStatus(recruiter, id, status, recruiterNotes);
            redirectAttributes.addFlashAttribute("successMessage", "Candidate status updated to " + status.name() + ".");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        if (redirectToDetail) {
            return "redirect:/recruiter/applicants/" + id;
        }
        return (selectedJobId != null && !selectedJobId.isBlank())
            ? "redirect:/recruiter/applicants?jobId=" + selectedJobId
            : "redirect:/recruiter/applicants";
    }
}
