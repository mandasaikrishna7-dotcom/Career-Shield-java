package com.careershield.service;

import com.careershield.entity.*;
import com.careershield.repository.*;
import java.io.IOException;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class StudentService {

    private final StudentProfileRepository studentProfileRepository;
    private final UserRepository userRepository;
    private final ResumeRepository resumeRepository;
    private final ResumeFileRepository resumeFileRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final SavedJobRepository savedJobRepository;
    private final MatchingService matchingService;
    private final ResumeParserService resumeParserService;
    private final NotificationService notificationService;
    private final AiCareerAssistantService aiCareerAssistantService;

    public StudentService(
        StudentProfileRepository studentProfileRepository,
        UserRepository userRepository,
        ResumeRepository resumeRepository,
        ResumeFileRepository resumeFileRepository,
        JobRepository jobRepository,
        ApplicationRepository applicationRepository,
        SavedJobRepository savedJobRepository,
        MatchingService matchingService,
        ResumeParserService resumeParserService,
        NotificationService notificationService,
        AiCareerAssistantService aiCareerAssistantService
    ) {
        this.studentProfileRepository = studentProfileRepository;
        this.userRepository = userRepository;
        this.resumeRepository = resumeRepository;
        this.resumeFileRepository = resumeFileRepository;
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.savedJobRepository = savedJobRepository;
        this.matchingService = matchingService;
        this.resumeParserService = resumeParserService;
        this.notificationService = notificationService;
        this.aiCareerAssistantService = aiCareerAssistantService;
    }

    public record JobRecommendationView(
        Job job,
        MatchingService.JobMatchResult match,
        boolean saved,
        ApplicationStatus applicationStatus
    ) {}

    @Transactional
    public StudentProfile getOrCreateProfile(User user) {
        return studentProfileRepository.findByUserId(user.getId()).orElseGet(() -> {
            StudentProfile p = new StudentProfile();
            p.setUser(user);
            return studentProfileRepository.save(p);
        });
    }

    @Transactional(readOnly = true)
    public List<Resume> getResumes(String studentProfileId) {
        return resumeRepository.findByStudentProfileIdOrderByCreatedAtDesc(studentProfileId);
    }

    @Transactional
    public Resume uploadAndAnalyzeResume(User user, MultipartFile file, String targetRole) throws IOException {
        StudentProfile profile = getOrCreateProfile(user);
        String rawText = resumeParserService.validateAndExtractText(file);
        byte[] originalBytes = file.getBytes();
        String roleHint = (targetRole != null && !targetRole.isBlank()) ? targetRole.trim() : profile.getTargetRole();
        ResumeParserService.ParsedResumeResult parsed = resumeParserService.analyzeResume(rawText, roleHint);

        Resume resume = new Resume();
        resume.setStudentProfile(profile);
        String safeFileName = (file.getOriginalFilename() == null || file.getOriginalFilename().isBlank())
            ? "resume.pdf"
            : file.getOriginalFilename().replaceAll("[\\\\/\\r\\n]+", "_").trim();
        resume.setFileName(safeFileName);
        boolean isPdf = safeFileName.toLowerCase(Locale.ROOT).endsWith(".pdf");
        String contentType = file.getContentType();
        if (contentType == null || contentType.isBlank() || "application/octet-stream".equalsIgnoreCase(contentType)) {
            contentType = isPdf
                ? "application/pdf"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        }
        resume.setFileType(contentType);
        resume.setFileSizeBytes(originalBytes.length);
        resume.setRawText(parsed.rawText());
        resume.setParsedContact(parsed.parsedContact());
        resume.setParsedEducation(parsed.parsedEducation());
        resume.setParsedProjects(parsed.parsedProjects());
        resume.setParsedExperience(parsed.parsedExperience());
        resume.setParsedCertifications(parsed.parsedCertifications());
        resume.setMissingSkills(parsed.missingSkills());
        resume.setStrengths(parsed.strengths());
        resume.setWeaknesses(parsed.weaknesses());
        resume.setSuggestions(parsed.suggestions());
        resume.setQualityScore(parsed.qualityScore());
        resume.setAnalysisProvider(parsed.analysisProvider());

        List<ExtractedSkill> skillEntities = new ArrayList<>();
        for (ResumeParserService.ExtractedSkillDto dto : parsed.extractedSkills()) {
            ExtractedSkill es = new ExtractedSkill();
            es.setResume(resume);
            es.setName(dto.name());
            es.setCategory(dto.category());
            es.setConfidence(dto.confidence());
            skillEntities.add(es);
        }
        resume.setExtractedSkills(skillEntities);
        Resume saved = resumeRepository.save(resume);

        if (!resumeFileRepository.existsByResumeId(saved.getId())) {
            ResumeFile rf = new ResumeFile();
            rf.setId(saved.getId());
            rf.setResume(saved);
            rf.setFileName(safeFileName);
            rf.setMimeType(contentType);
            rf.setFileExtension(isPdf ? "pdf" : "docx");
            rf.setFileSizeBytes(originalBytes.length);
            rf.setFileData(originalBytes);
            resumeFileRepository.save(rf);
        }

        // Merge newly extracted skills without overwriting user-curated skills
        LinkedHashSet<String> mergedTech = new LinkedHashSet<>(profile.getTechnicalSkills());
        LinkedHashSet<String> mergedSoft = new LinkedHashSet<>(profile.getSoftSkills());
        for (ResumeParserService.ExtractedSkillDto s : parsed.extractedSkills()) {
            if (s.category() == SkillCategory.SOFT) mergedSoft.add(s.name());
            else mergedTech.add(s.name());
        }
        LinkedHashSet<String> mergedCerts = new LinkedHashSet<>(profile.getCertifications());
        mergedCerts.addAll(parsed.parsedCertifications());

        profile.setTechnicalSkills(new ArrayList<>(mergedTech));
        profile.setSoftSkills(new ArrayList<>(mergedSoft));
        profile.setCertifications(new ArrayList<>(mergedCerts));
        studentProfileRepository.save(profile);

        notificationService.createNotification(
            user,
            "Resume Analysis Complete",
            saved.getFileName() + " scored " + saved.getQualityScore() + "/100 with " + saved.getExtractedSkills().size() + " extracted skills.",
            "SUCCESS",
            "/student/resume"
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public List<JobRecommendationView> getRecommendedJobs(StudentProfile profile, String query, String workMode) {
        List<Job> activeJobs = jobRepository.findByStatusOrderByCreatedAtDesc(JobStatus.ACTIVE);
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        String wm = workMode == null ? "ALL" : workMode.trim();

        Set<String> savedIds = new HashSet<>();
        for (SavedJob sj : savedJobRepository.findByStudentIdOrderBySavedAtDesc(profile.getId())) {
            savedIds.add(sj.getJob().getId());
        }
        Map<String, ApplicationStatus> appMap = new HashMap<>();
        for (Application a : applicationRepository.findByStudentIdOrderByAppliedAtDesc(profile.getId())) {
            appMap.put(a.getJob().getId(), a.getStatus());
        }

        List<JobRecommendationView> results = new ArrayList<>();
        for (Job job : activeJobs) {
            if (!"ALL".equalsIgnoreCase(wm) && !wm.isBlank() && !wm.equalsIgnoreCase(job.getWorkMode())) {
                continue;
            }
            if (!q.isEmpty()) {
                boolean matchesText = job.getTitle().toLowerCase(Locale.ROOT).contains(q)
                    || job.getCompany().getName().toLowerCase(Locale.ROOT).contains(q)
                    || job.getLocation().toLowerCase(Locale.ROOT).contains(q)
                    || job.getSkills().stream().anyMatch(s -> s.getSkillName().toLowerCase(Locale.ROOT).contains(q));
                if (!matchesText) continue;
            }
            MatchingService.JobMatchResult match = matchingService.computeJobMatch(profile, job);
            results.add(new JobRecommendationView(job, match, savedIds.contains(job.getId()), appMap.get(job.getId())));
        }
        results.sort(Comparator.comparingInt((JobRecommendationView v) -> v.match().matchScore()).reversed());
        return results;
    }

    @Transactional
    public void saveJob(StudentProfile profile, String jobId) {
        Job job = jobRepository.findById(jobId).orElseThrow(() -> new IllegalArgumentException("Job not found"));
        if (savedJobRepository.findByJobIdAndStudentId(jobId, profile.getId()).isEmpty()) {
            SavedJob sj = new SavedJob();
            sj.setJob(job);
            sj.setStudent(profile);
            savedJobRepository.save(sj);
        }
    }

    @Transactional
    public void unsaveJob(StudentProfile profile, String jobId) {
        savedJobRepository.deleteByJobIdAndStudentId(jobId, profile.getId());
    }

    @Transactional
    public void applyToJob(User user, StudentProfile profile, String jobId, String coverNote) {
        Job job = jobRepository.findWithDetailsById(jobId)
            .orElseThrow(() -> new IllegalArgumentException("This job posting is no longer available."));
        if (job.getStatus() != JobStatus.ACTIVE) {
            throw new IllegalArgumentException("This job posting is no longer active.");
        }
        if (applicationRepository.findByJobIdAndStudentId(jobId, profile.getId()).isPresent()) {
            throw new IllegalArgumentException("You have already applied to this job.");
        }

        MatchingService.JobMatchResult match = matchingService.computeJobMatch(profile, job);
        Application app = new Application();
        app.setJob(job);
        app.setStudent(profile);
        app.setStatus(ApplicationStatus.APPLIED);
        app.setMatchScore(match.matchScore());
        app.setMatchedSkills(match.matchedSkills());
        app.setMissingSkills(match.missingSkills());
        app.setMatchExplanation(aiCareerAssistantService.enhanceJobMatchExplanation(profile, job, match));
        app.setCoverNote(coverNote == null || coverNote.isBlank()
            ? "Applying for " + job.getTitle() + " with a " + match.matchScore() + "% Career Shield match score."
            : coverNote.trim());
        applicationRepository.save(app);

        notificationService.createNotification(
            job.getRecruiter().getUser(),
            "New Candidate Application",
            user.getFullName() + " applied for " + job.getTitle() + " (" + match.matchScore() + "% match).",
            "INFO",
            "/recruiter/applicants?jobId=" + job.getId()
        );
    }

    @Transactional(readOnly = true)
    public MatchingService.SkillGapResult analyzeSkillGap(StudentProfile profile, String track, String jobId) {
        List<String> existing = new ArrayList<>(profile.getTechnicalSkills());
        existing.addAll(profile.getSoftSkills());

        if (jobId != null && !jobId.isBlank()) {
            Optional<Job> jobOpt = jobRepository.findWithDetailsById(jobId.trim());
            if (jobOpt.isPresent()) {
                Job job = jobOpt.get();
                List<MatchingService.SkillSpec> specs = job.getSkills().stream()
                    .map(s -> new MatchingService.SkillSpec(s.getSkillName(), s.getRequirementType(), s.getCategory(), s.getPriority()))
                    .toList();
                return matchingService.computeSkillGap(existing, specs, job.getTitle() + " (" + job.getCompany().getName() + ")");
            }
        }

        String targetTitle = (track != null && !track.isBlank()) ? track.trim()
            : (profile.getTargetRole() != null && !profile.getTargetRole().isBlank() ? profile.getTargetRole() : "Full Stack Developer");
        List<MatchingService.SkillSpec> specs = MatchingService.CAREER_TRACKS.getOrDefault(
            targetTitle, MatchingService.CAREER_TRACKS.get("Full Stack Developer")
        );
        return matchingService.computeSkillGap(existing, specs, targetTitle);
    }

    @Transactional(readOnly = true)
    public Set<String> getStoredResumeFileIds(Collection<Resume> resumes) {
        if (resumes == null || resumes.isEmpty()) {
            return Set.of();
        }
        List<String> ids = resumes.stream().map(Resume::getId).toList();
        return new HashSet<>(resumeFileRepository.findResumeIdsWithStoredFile(ids));
    }

    @Transactional(readOnly = true)
    public Optional<ResumeFile> getOwnedResumeFile(User user, String resumeId) {
        StudentProfile profile = getOrCreateProfile(user);
        Resume resume = resumeRepository.findWithDetailsById(resumeId)
            .orElseThrow(() -> new IllegalArgumentException("Resume not found."));
        if (!resume.getStudentProfile().getId().equals(profile.getId())) {
            throw new SecurityException("Unauthorized access to resume file.");
        }
        return resumeFileRepository.findByResumeId(resumeId);
    }

    @Transactional
    public void deleteOwnedResume(User user, String resumeId) {
        StudentProfile profile = getOrCreateProfile(user);
        Resume resume = resumeRepository.findWithDetailsById(resumeId)
            .orElseThrow(() -> new IllegalArgumentException("Resume not found."));
        if (!resume.getStudentProfile().getId().equals(profile.getId())) {
            throw new SecurityException("Unauthorized resume deletion.");
        }
        resumeFileRepository.findByResumeId(resumeId).ifPresent(resumeFileRepository::delete);
        resumeRepository.delete(resume);
    }

    @Transactional
    public void withdrawApplication(User user, StudentProfile profile, String applicationId) {
        Application app = applicationRepository.findWithDetailsById(applicationId)
            .orElseThrow(() -> new IllegalArgumentException("Application not found."));
        if (!app.getStudent().getId().equals(profile.getId())) {
            throw new SecurityException("Unauthorized application withdrawal.");
        }
        if (app.getStatus() == ApplicationStatus.SELECTED || app.getStatus() == ApplicationStatus.REJECTED) {
            throw new IllegalArgumentException("Finalized applications cannot be withdrawn.");
        }
        applicationRepository.delete(app);
    }

    @Transactional
    public void updateSettings(
        User user,
        String fullName,
        String headline,
        String bio,
        String phone,
        String location,
        String university,
        String degree,
        String major,
        Integer graduationYear,
        Double gpa,
        String targetRole,
        String technicalSkillsCsv,
        String softSkillsCsv,
        String certificationsCsv,
        String githubUrl,
        String linkedinUrl,
        String portfolioUrl
    ) {
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
            userRepository.save(user);
        }
        StudentProfile p = getOrCreateProfile(user);
        p.setHeadline(blankToNull(headline));
        p.setBio(blankToNull(bio));
        p.setPhone(blankToNull(phone));
        p.setLocation(blankToNull(location));
        p.setUniversity(blankToNull(university));
        p.setDegree(blankToNull(degree));
        p.setMajor(blankToNull(major));
        p.setGraduationYear(graduationYear);
        p.setGpa(gpa);
        p.setTargetRole(blankToNull(targetRole));
        p.setTechnicalSkills(splitCsv(technicalSkillsCsv));
        p.setSoftSkills(splitCsv(softSkillsCsv));
        p.setCertifications(splitCsv(certificationsCsv));
        p.setGithubUrl(blankToNull(githubUrl));
        p.setLinkedinUrl(blankToNull(linkedinUrl));
        p.setPortfolioUrl(blankToNull(portfolioUrl));
        studentProfileRepository.save(p);
    }

    private List<String> splitCsv(String csv) {
        if (csv == null || csv.isBlank()) return new ArrayList<>();
        LinkedHashSet<String> set = new LinkedHashSet<>();
        for (String part : csv.split(",")) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty()) set.add(trimmed);
        }
        return new ArrayList<>(set);
    }

    private String blankToNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }
}
