package com.careershield.controller;

import com.careershield.entity.*;
import com.careershield.repository.ApplicationRepository;
import com.careershield.repository.JobRepository;
import com.careershield.repository.SavedJobRepository;
import com.careershield.service.AiCareerAssistantService;
import com.careershield.service.MatchingService;
import com.careershield.service.StudentService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/student")
public class StudentController {

    private final StudentService studentService;
    private final MatchingService matchingService;
    private final ApplicationRepository applicationRepository;
    private final SavedJobRepository savedJobRepository;
    private final JobRepository jobRepository;
    private final ObjectMapper objectMapper;
    private final AiCareerAssistantService aiCareerAssistantService;

    public StudentController(
        StudentService studentService,
        MatchingService matchingService,
        ApplicationRepository applicationRepository,
        SavedJobRepository savedJobRepository,
        JobRepository jobRepository,
        ObjectMapper objectMapper,
        AiCareerAssistantService aiCareerAssistantService
    ) {
        this.studentService = studentService;
        this.matchingService = matchingService;
        this.applicationRepository = applicationRepository;
        this.savedJobRepository = savedJobRepository;
        this.jobRepository = jobRepository;
        this.objectMapper = objectMapper;
        this.aiCareerAssistantService = aiCareerAssistantService;
    }

    @GetMapping("/dashboard")
    public String dashboard(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        List<Resume> resumes = studentService.getResumes(profile.getId());
        Resume latestResume = resumes.isEmpty() ? null : resumes.get(0);
        List<StudentService.JobRecommendationView> recommended = studentService.getRecommendedJobs(profile, null, "ALL");
        List<Application> applications = applicationRepository.findByStudentIdOrderByAppliedAtDesc(profile.getId());
        List<SavedJob> savedJobs = savedJobRepository.findByStudentIdOrderBySavedAtDesc(profile.getId());

        int resumeScore = latestResume != null ? latestResume.getQualityScore() : 0;
        int topMatchScore = recommended.isEmpty() ? 0 : recommended.get(0).match().matchScore();

        // Build radar chart axes using top recommended job or target role track
        MatchingService.SkillGapResult gap = studentService.analyzeSkillGap(
            profile,
            profile.getTargetRole(),
            recommended.isEmpty() ? null : recommended.get(0).job().getId()
        );

        model.addAttribute("profile", profile);
        model.addAttribute("latestResume", latestResume);
        model.addAttribute("resumeCount", resumes.size());
        model.addAttribute("resumeScore", resumeScore);
        model.addAttribute("skillsCount", profile.getTechnicalSkills().size() + profile.getSoftSkills().size());
        model.addAttribute("topMatchScore", topMatchScore);
        model.addAttribute("applicationCount", applications.size());
        model.addAttribute("savedCount", savedJobs.size());
        model.addAttribute("recommendedJobs", recommended.stream().limit(4).toList());
        model.addAttribute("radarJson", toRadarJson(gap, profile));
        model.addAttribute("radarTarget", gap.targetTitle());
        return "student/dashboard";
    }

    @GetMapping("/resume")
    public String resumePage(@ModelAttribute(name = "currentUser", binding = false) User user,
                             @RequestParam(required = false) String resumeId,
                             Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        List<Resume> resumes = studentService.getResumes(profile.getId());

        Resume activeResume = null;
        if (!resumes.isEmpty()) {
            if (resumeId != null && !resumeId.isBlank()) {
                activeResume = resumes.stream()
                    .filter(r -> r.getId().equals(resumeId))
                    .findFirst()
                    .orElse(resumes.get(0));
            } else {
                activeResume = resumes.get(0);
            }
        }

        Set<String> storedFileIds = studentService.getStoredResumeFileIds(resumes);
        model.addAttribute("profile", profile);
        model.addAttribute("resumes", resumes);
        model.addAttribute("activeResume", activeResume);
        model.addAttribute("storedFileIds", storedFileIds);
        model.addAttribute("activeHasOriginalFile", activeResume != null && storedFileIds.contains(activeResume.getId()));
        model.addAttribute("careerTracks", MatchingService.CAREER_TRACKS.keySet());
        model.addAttribute("radarJson", toResumeRadarJson(activeResume, profile));
        return "student/resume";
    }

    @GetMapping("/resume/{id}/download")
    public ResponseEntity<byte[]> downloadResume(@ModelAttribute(name = "currentUser", binding = false) User user,
                                                 @PathVariable String id,
                                                 @RequestParam(defaultValue = "false") boolean inline) {
        try {
            Optional<ResumeFile> fileOpt = studentService.getOwnedResumeFile(user, id);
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

    @PostMapping("/resume/{id}/delete")
    public String deleteResume(@ModelAttribute(name = "currentUser", binding = false) User user,
                               @PathVariable String id,
                               RedirectAttributes redirectAttributes) {
        try {
            studentService.deleteOwnedResume(user, id);
            redirectAttributes.addFlashAttribute("successMessage", "Resume version deleted.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/student/resume";
    }

    @PostMapping("/resume")
    public String uploadResume(@ModelAttribute(name = "currentUser", binding = false) User user,
                               @RequestParam("file") MultipartFile file,
                               @RequestParam(required = false) String targetRole,
                               RedirectAttributes redirectAttributes) {
        try {
            Resume saved = studentService.uploadAndAnalyzeResume(user, file, targetRole);
            redirectAttributes.addFlashAttribute("successMessage",
                "Analyzed " + saved.getFileName() + " (" + saved.getQualityScore() + "/100, provider: " + saved.getAnalysisProvider() + ").");
            return "redirect:/student/resume?resumeId=" + saved.getId();
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
            return "redirect:/student/resume";
        }
    }

    @GetMapping("/jobs")
    public String jobsPage(@ModelAttribute(name = "currentUser", binding = false) User user,
                           @RequestParam(required = false) String q,
                           @RequestParam(required = false, defaultValue = "ALL") String workMode,
                           Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        List<StudentService.JobRecommendationView> jobs = studentService.getRecommendedJobs(profile, q, workMode);
        model.addAttribute("profile", profile);
        model.addAttribute("jobs", jobs);
        model.addAttribute("q", q == null ? "" : q);
        model.addAttribute("workMode", workMode);
        return "student/jobs";
    }

    @PostMapping("/jobs/save")
    public String saveJob(@ModelAttribute(name = "currentUser", binding = false) User user,
                          @RequestParam String jobId,
                          @RequestParam(required = false, defaultValue = "/student/jobs") String redirectTo,
                          RedirectAttributes redirectAttributes) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        try {
            studentService.saveJob(profile, jobId);
            redirectAttributes.addFlashAttribute("successMessage", "Job saved to your bookmarks.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:" + safeRedirect(redirectTo);
    }

    @PostMapping("/jobs/unsave")
    public String unsaveJob(@ModelAttribute(name = "currentUser", binding = false) User user,
                            @RequestParam String jobId,
                            @RequestParam(required = false, defaultValue = "/student/jobs") String redirectTo,
                            RedirectAttributes redirectAttributes) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        studentService.unsaveJob(profile, jobId);
        redirectAttributes.addFlashAttribute("successMessage", "Removed job from bookmarks.");
        return "redirect:" + safeRedirect(redirectTo);
    }

    @PostMapping("/jobs/apply")
    public String applyJob(@ModelAttribute(name = "currentUser", binding = false) User user,
                           @RequestParam String jobId,
                           @RequestParam(required = false) String coverNote,
                           @RequestParam(required = false, defaultValue = "/student/jobs") String redirectTo,
                           RedirectAttributes redirectAttributes) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        try {
            studentService.applyToJob(user, profile, jobId, coverNote);
            redirectAttributes.addFlashAttribute("successMessage", "Application submitted with real-time compatibility score!");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:" + safeRedirect(redirectTo);
    }

    @GetMapping("/skill-gap")
    public String skillGapPage(@ModelAttribute(name = "currentUser", binding = false) User user,
                               @RequestParam(required = false) String track,
                               @RequestParam(required = false) String jobId,
                               Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        String selectedTrack = (track != null && !track.isBlank()) ? track :
            (profile.getTargetRole() != null && !profile.getTargetRole().isBlank() ? profile.getTargetRole() : "Full Stack Developer");
        MatchingService.SkillGapResult gap = studentService.analyzeSkillGap(profile, selectedTrack, jobId);
        List<Job> activeJobs = jobRepository.findByStatusOrderByCreatedAtDesc(JobStatus.ACTIVE);

        model.addAttribute("profile", profile);
        model.addAttribute("gap", gap);
        model.addAttribute("careerTracks", MatchingService.CAREER_TRACKS.keySet());
        model.addAttribute("selectedTrack", selectedTrack);
        model.addAttribute("selectedJobId", jobId == null ? "" : jobId);
        model.addAttribute("activeJobs", activeJobs);
        model.addAttribute("radarJson", toRadarJson(gap, profile));
        model.addAttribute("aiGuidance", aiCareerAssistantService.explainSkillGap(profile, gap));
        return "student/skill-gap";
    }

    @GetMapping("/roadmap")
    public String roadmapPage(@ModelAttribute(name = "currentUser", binding = false) User user,
                              @RequestParam(required = false) String track,
                              Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        String selectedTrack = (track != null && !track.isBlank()) ? track :
            (profile.getTargetRole() != null && !profile.getTargetRole().isBlank() ? profile.getTargetRole() : "Full Stack Developer");
        MatchingService.SkillGapResult gap = studentService.analyzeSkillGap(profile, selectedTrack, null);

        int totalHours = gap.roadmap().stream().mapToInt(MatchingService.RoadmapStep::estimatedHours).sum();
        model.addAttribute("profile", profile);
        model.addAttribute("gap", gap);
        model.addAttribute("careerTracks", MatchingService.CAREER_TRACKS.keySet());
        model.addAttribute("selectedTrack", selectedTrack);
        model.addAttribute("totalHours", totalHours);
        model.addAttribute("aiGuidance", aiCareerAssistantService.personalizeLearningRecommendations(profile, gap));
        return "student/roadmap";
    }

    @GetMapping("/saved-jobs")
    public String savedJobsPage(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        List<SavedJob> saved = savedJobRepository.findByStudentIdOrderBySavedAtDesc(profile.getId());
        Map<String, ApplicationStatus> appMap = new HashMap<>();
        for (Application a : applicationRepository.findByStudentIdOrderByAppliedAtDesc(profile.getId())) {
            appMap.put(a.getJob().getId(), a.getStatus());
        }
        List<StudentService.JobRecommendationView> items = saved.stream()
            .map(sj -> new StudentService.JobRecommendationView(
                sj.getJob(),
                matchingService.computeJobMatch(profile, sj.getJob()),
                true,
                appMap.get(sj.getJob().getId())
            ))
            .toList();
        model.addAttribute("savedJobs", items);
        return "student/saved-jobs";
    }

    @GetMapping("/applications")
    public String applicationsPage(@ModelAttribute(name = "currentUser", binding = false) User user, Model model) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        List<Application> applications = applicationRepository.findByStudentIdOrderByAppliedAtDesc(profile.getId());
        model.addAttribute("applications", applications);
        return "student/applications";
    }

    @PostMapping("/applications/{id}/withdraw")
    public String withdrawApplication(@ModelAttribute(name = "currentUser", binding = false) User user,
                                      @PathVariable String id,
                                      RedirectAttributes redirectAttributes) {
        StudentProfile profile = studentService.getOrCreateProfile(user);
        try {
            studentService.withdrawApplication(user, profile, id);
            redirectAttributes.addFlashAttribute("successMessage", "Application withdrawn.");
        } catch (Exception ex) {
            redirectAttributes.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/student/applications";
    }

    private String safeRedirect(String path) {
        if (path != null && path.startsWith("/student/") && !path.startsWith("//") && !path.contains("\n") && !path.contains("\r")) {
            return path;
        }
        return "/student/jobs";
    }

    private String toRadarJson(MatchingService.SkillGapResult gap, StudentProfile profile) {
        List<Map<String, Object>> axes = new ArrayList<>();
        Set<String> availableLower = new HashSet<>();
        for (String s : profile.getTechnicalSkills()) availableLower.add(s.toLowerCase(Locale.ROOT));
        for (String s : profile.getSoftSkills()) availableLower.add(s.toLowerCase(Locale.ROOT));

        LinkedHashSet<String> combined = new LinkedHashSet<>();
        combined.addAll(gap.availableSkills());
        combined.addAll(gap.missingSkills());
        for (String s : combined) {
            if (axes.size() >= 8) break;
            boolean has = availableLower.contains(s.toLowerCase(Locale.ROOT));
            axes.add(Map.of(
                "skill", s,
                "yourLevel", has ? 88 : 28,
                "targetLevel", 75
            ));
        }
        return serializeAxes(axes);
    }

    private String toResumeRadarJson(Resume resume, StudentProfile profile) {
        List<Map<String, Object>> axes = new ArrayList<>();
        if (resume != null) {
            for (ExtractedSkill s : resume.getExtractedSkills()) {
                if (axes.size() >= 5) break;
                axes.add(Map.of(
                    "skill", s.getName(),
                    "yourLevel", (int) Math.round(s.getConfidence() * 100),
                    "targetLevel", 75
                ));
            }
            for (String m : resume.getMissingSkills()) {
                if (axes.size() >= 8) break;
                axes.add(Map.of(
                    "skill", m,
                    "yourLevel", 25,
                    "targetLevel", 75
                ));
            }
        } else {
            for (String s : profile.getTechnicalSkills()) {
                if (axes.size() >= 8) break;
                axes.add(Map.of("skill", s, "yourLevel", 85, "targetLevel", 75));
            }
        }
        return serializeAxes(axes);
    }

    private String serializeAxes(List<Map<String, Object>> axes) {
        if (axes.size() < 3) {
            List<String> defaults = List.of("JavaScript", "Java", "SQL", "Docker", "REST APIs", "Git");
            for (String d : defaults) {
                if (axes.size() >= 6) break;
                boolean exists = axes.stream().anyMatch(a -> d.equalsIgnoreCase(String.valueOf(a.get("skill"))));
                if (!exists) axes.add(Map.of("skill", d, "yourLevel", 35, "targetLevel", 75));
            }
        }
        try {
            return objectMapper.writeValueAsString(axes);
        } catch (JsonProcessingException e) {
            return "[]";
        }
    }
}
