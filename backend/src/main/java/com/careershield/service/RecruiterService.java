package com.careershield.service;

import com.careershield.entity.*;
import com.careershield.repository.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecruiterService {

    private final RecruiterProfileRepository recruiterProfileRepository;
    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final ResumeRepository resumeRepository;
    private final ResumeFileRepository resumeFileRepository;
    private final NotificationService notificationService;
    private final AiCareerAssistantService aiCareerAssistantService;

    public RecruiterService(
        RecruiterProfileRepository recruiterProfileRepository,
        CompanyRepository companyRepository,
        UserRepository userRepository,
        JobRepository jobRepository,
        ApplicationRepository applicationRepository,
        ResumeRepository resumeRepository,
        ResumeFileRepository resumeFileRepository,
        NotificationService notificationService,
        AiCareerAssistantService aiCareerAssistantService
    ) {
        this.recruiterProfileRepository = recruiterProfileRepository;
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.resumeRepository = resumeRepository;
        this.resumeFileRepository = resumeFileRepository;
        this.notificationService = notificationService;
        this.aiCareerAssistantService = aiCareerAssistantService;
    }

    @Transactional
    public RecruiterProfile getRecruiterProfile(User user) {
        return recruiterProfileRepository.findByUserId(user.getId()).orElseGet(() -> {
            Company fallbackCompany = companyRepository.findByNameIgnoreCase("Career Shield Partner")
                .orElseGet(() -> {
                    Company c = new Company();
                    c.setName("Career Shield Partner");
                    c.setIndustry("Technology");
                    c.setLocation("Remote");
                    return companyRepository.save(c);
                });
            RecruiterProfile rp = new RecruiterProfile();
            rp.setUser(user);
            rp.setCompany(fallbackCompany);
            rp.setJobTitle("Talent Recruiter");
            rp.setVerified(true);
            RecruiterProfile saved = recruiterProfileRepository.save(rp);
            return recruiterProfileRepository.findByUserId(user.getId()).orElse(saved);
        });
    }

    @Transactional(readOnly = true)
    public List<Job> getJobsForRecruiter(String recruiterId) {
        return jobRepository.findByRecruiterIdOrderByCreatedAtDesc(recruiterId);
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getApplicationCounts(List<Job> jobs) {
        Map<String, Long> map = new HashMap<>();
        for (Job j : jobs) {
            map.put(j.getId(), applicationRepository.countByJobId(j.getId()));
        }
        return map;
    }

    @Transactional
    public Job createOrUpdateJob(
        RecruiterProfile recruiter,
        String existingJobId,
        String title,
        String description,
        String location,
        String workMode,
        String employmentType,
        String experienceLevel,
        String minEducation,
        double minExperienceYrs,
        Integer salaryMin,
        Integer salaryMax,
        JobStatus status,
        String requiredSkillsCsv,
        String optionalSkillsCsv
    ) {
        Job job;
        if (existingJobId != null && !existingJobId.isBlank()) {
            job = jobRepository.findWithDetailsById(existingJobId)
                .orElseThrow(() -> new IllegalArgumentException("Job not found"));
            if (!job.getRecruiter().getId().equals(recruiter.getId())) {
                throw new SecurityException("Unauthorized job edit");
            }
            job.getSkills().clear();
        } else {
            job = new Job();
            job.setRecruiter(recruiter);
            job.setCompany(recruiter.getCompany());
        }

        job.setTitle(title.trim());
        job.setDescription(description.trim());
        job.setLocation(location.trim());
        job.setWorkMode(workMode);
        job.setEmploymentType(employmentType);
        job.setExperienceLevel(experienceLevel);
        job.setMinEducation(minEducation);
        job.setMinExperienceYrs(minExperienceYrs);
        job.setSalaryMin(salaryMin);
        job.setSalaryMax(salaryMax);
        job.setStatus(status != null ? status : JobStatus.ACTIVE);

        Set<String> seen = new HashSet<>();
        String effReq = requiredSkillsCsv;
        String effOpt = optionalSkillsCsv;
        if ((effReq == null || effReq.isBlank()) && (effOpt == null || effOpt.isBlank())) {
            AiCareerAssistantService.JobDescriptionAnalysis analyzed =
                aiCareerAssistantService.analyzeJobDescription(title, description);
            effReq = String.join(", ", analyzed.requiredSkills());
            effOpt = String.join(", ", analyzed.optionalSkills());
        }
        addJobSkills(job, effReq, SkillRequirementType.REQUIRED, PriorityLevel.HIGH, seen);
        addJobSkills(job, effOpt, SkillRequirementType.OPTIONAL, PriorityLevel.MEDIUM, seen);

        return jobRepository.save(job);
    }

    private void addJobSkills(Job job, String csv, SkillRequirementType type, PriorityLevel priority, Set<String> seen) {
        if (csv == null || csv.isBlank()) return;
        for (String raw : csv.split(",")) {
            String name = raw.trim();
            if (name.isEmpty()) continue;
            if (seen.add(name.toLowerCase(Locale.ROOT))) {
                JobSkill js = new JobSkill();
                js.setJob(job);
                js.setSkillName(name);
                js.setRequirementType(type);
                js.setCategory(isSoftSkill(name) ? SkillCategory.SOFT : SkillCategory.TECHNICAL);
                js.setPriority(priority);
                job.getSkills().add(js);
            }
        }
    }

    private boolean isSoftSkill(String name) {
        String low = name.toLowerCase(Locale.ROOT);
        return low.equals("communication") || low.equals("team collaboration") || low.equals("problem solving")
            || low.equals("leadership") || low.equals("agile") || low.equals("analytical thinking");
    }

    @Transactional
    public void deleteJob(RecruiterProfile recruiter, String jobId) {
        Job job = jobRepository.findWithDetailsById(jobId).orElseThrow(() -> new IllegalArgumentException("Job not found"));
        if (!job.getRecruiter().getId().equals(recruiter.getId())) {
            throw new SecurityException("Unauthorized job delete");
        }
        jobRepository.delete(job);
    }

    @Transactional(readOnly = true)
    public List<Application> getApplicants(String recruiterId, String jobId) {
        return getApplicants(recruiterId, jobId, null);
    }

    @Transactional(readOnly = true)
    public List<Application> getApplicants(String recruiterId, String jobId, ApplicationStatus statusFilter) {
        List<Application> base = (jobId != null && !jobId.isBlank())
            ? applicationRepository.findByJobIdAndJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(jobId, recruiterId)
            : applicationRepository.findByJobRecruiterIdOrderByMatchScoreDescAppliedAtDesc(recruiterId);
        if (statusFilter == null) {
            return base;
        }
        return base.stream().filter(a -> a.getStatus() == statusFilter).toList();
    }

    @Transactional(readOnly = true)
    public Application getApplicantApplication(RecruiterProfile recruiter, String applicationId) {
        Application app = applicationRepository.findWithDetailsById(applicationId)
            .orElseThrow(() -> new IllegalArgumentException("Application not found."));
        if (!app.getJob().getRecruiter().getId().equals(recruiter.getId())) {
            throw new SecurityException("Unauthorized access to applicant profile.");
        }
        return app;
    }

    @Transactional(readOnly = true)
    public List<Resume> getCandidateResumes(String studentProfileId) {
        return resumeRepository.findByStudentProfileIdOrderByCreatedAtDesc(studentProfileId);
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
    public Optional<ResumeFile> getCandidateResumeFile(RecruiterProfile recruiter, String applicationId, String resumeId) {
        Application app = getApplicantApplication(recruiter, applicationId);
        List<Resume> resumes = resumeRepository.findByStudentProfileIdOrderByCreatedAtDesc(app.getStudent().getId());
        if (resumes.isEmpty()) {
            return Optional.empty();
        }
        Resume target;
        if (resumeId != null && !resumeId.isBlank()) {
            target = resumes.stream()
                .filter(r -> r.getId().equals(resumeId))
                .findFirst()
                .orElseThrow(() -> new SecurityException("Resume does not belong to this applicant."));
        } else {
            target = resumes.stream()
                .filter(r -> resumeFileRepository.existsByResumeId(r.getId()))
                .findFirst()
                .orElse(resumes.get(0));
        }
        return resumeFileRepository.findByResumeId(target.getId());
    }

    @Transactional
    public void updateApplicantStatus(RecruiterProfile recruiter, String applicationId, ApplicationStatus status, String recruiterNotes) {
        Application app = applicationRepository.findById(applicationId)
            .orElseThrow(() -> new IllegalArgumentException("Application not found"));
        if (!app.getJob().getRecruiter().getId().equals(recruiter.getId())) {
            throw new SecurityException("Unauthorized application update");
        }
        app.setStatus(status);
        if (recruiterNotes != null) {
            app.setRecruiterNotes(recruiterNotes.isBlank() ? null : recruiterNotes.trim());
        }
        applicationRepository.save(app);

        notificationService.createNotification(
            app.getStudent().getUser(),
            "Application Status Updated: " + app.getJob().getTitle(),
            "Your application status is now " + status.name().replace('_', ' ') + ".",
            status == ApplicationStatus.SELECTED ? "SUCCESS" : "INFO",
            "/student/applications"
        );
    }

    @Transactional
    public void updateRecruiterProfile(
        User user,
        String fullName,
        String jobTitle,
        String phone,
        String linkedinUrl,
        String companyName,
        String industry,
        String location,
        String size,
        String description,
        String website
    ) {
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
            userRepository.save(user);
        }
        RecruiterProfile rp = getRecruiterProfile(user);
        rp.setJobTitle(jobTitle.trim());
        rp.setPhone(phone == null || phone.isBlank() ? null : phone.trim());
        rp.setLinkedinUrl(linkedinUrl == null || linkedinUrl.isBlank() ? null : linkedinUrl.trim());
        Company c = rp.getCompany();
        if (companyName != null && !companyName.isBlank()) c.setName(companyName.trim());
        if (industry != null && !industry.isBlank()) c.setIndustry(industry.trim());
        if (location != null && !location.isBlank()) c.setLocation(location.trim());
        c.setSize(size == null || size.isBlank() ? null : size.trim());
        c.setDescription(description == null || description.isBlank() ? null : description.trim());
        c.setWebsite(website == null || website.isBlank() ? null : website.trim());
        companyRepository.save(c);
        recruiterProfileRepository.save(rp);
    }
}
