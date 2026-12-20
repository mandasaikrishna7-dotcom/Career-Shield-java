package com.careershield.service;

import com.careershield.entity.*;
import com.careershield.repository.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final ResumeRepository resumeRepository;
    private final JobSkillRepository jobSkillRepository;

    public AdminService(
        UserRepository userRepository,
        CompanyRepository companyRepository,
        JobRepository jobRepository,
        ApplicationRepository applicationRepository,
        ResumeRepository resumeRepository,
        JobSkillRepository jobSkillRepository
    ) {
        this.userRepository = userRepository;
        this.companyRepository = companyRepository;
        this.jobRepository = jobRepository;
        this.applicationRepository = applicationRepository;
        this.resumeRepository = resumeRepository;
        this.jobSkillRepository = jobSkillRepository;
    }

    public record SkillDemand(String skill, long count) {}

    public record AdminOverview(
        long totalStudents,
        long totalRecruiters,
        long totalCompanies,
        long totalJobs,
        long activeJobs,
        long totalApplications,
        long totalResumes,
        Map<String, Long> applicationsByStatus,
        List<SkillDemand> topDemandedSkills,
        List<Company> companies,
        List<Application> recentApplications
    ) {}

    @Transactional(readOnly = true)
    public AdminOverview getOverview() {
        long students = userRepository.countByRole(UserRole.STUDENT);
        long recruiters = userRepository.countByRole(UserRole.RECRUITER);
        long companiesCount = companyRepository.count();
        long totalJobs = jobRepository.count();
        long activeJobs = jobRepository.countByStatus(JobStatus.ACTIVE);
        long totalApps = applicationRepository.count();
        long totalResumes = resumeRepository.count();

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (Application app : applicationRepository.findAll()) {
            String key = app.getStatus().name();
            byStatus.put(key, byStatus.getOrDefault(key, 0L) + 1L);
        }

        Map<String, Long> skillCounts = new HashMap<>();
        for (JobSkill js : jobSkillRepository.findAll()) {
            skillCounts.put(js.getSkillName(), skillCounts.getOrDefault(js.getSkillName(), 0L) + 1L);
        }
        List<SkillDemand> topSkills = skillCounts.entrySet().stream()
            .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
            .limit(8)
            .map(e -> new SkillDemand(e.getKey(), e.getValue()))
            .collect(Collectors.toList());

        return new AdminOverview(
            students, recruiters, companiesCount, totalJobs, activeJobs, totalApps, totalResumes,
            byStatus, topSkills, companyRepository.findAllByOrderByCreatedAtDesc(),
            applicationRepository.findTop10ByOrderByAppliedAtDesc()
        );
    }

    @Transactional(readOnly = true)
    public List<User> getAllUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public List<User> getUsers(String roleFilter, String query) {
        String rf = roleFilter == null ? "ALL" : roleFilter.trim().toUpperCase(Locale.ROOT);
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
            .filter(u -> "ALL".equals(rf) || rf.isEmpty() || u.getRole().name().equals(rf))
            .filter(u -> q.isEmpty()
                || u.getFullName().toLowerCase(Locale.ROOT).contains(q)
                || u.getEmail().toLowerCase(Locale.ROOT).contains(q))
            .toList();
    }

    @Transactional
    public void toggleUserStatus(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (user.getRole() == UserRole.ADMIN) {
            throw new IllegalArgumentException("Admin status cannot be modified here.");
        }
        user.setActive(!user.isActive());
        userRepository.save(user);
    }

    @Transactional
    public void deleteUser(String userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (user.getRole() == UserRole.ADMIN) {
            throw new IllegalArgumentException("Admin account cannot be deleted.");
        }
        userRepository.delete(user);
    }

    @Transactional(readOnly = true)
    public List<Job> getAllJobs() {
        return jobRepository.findAllByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public List<Job> getJobs(String statusFilter, String query) {
        String sf = statusFilter == null ? "ALL" : statusFilter.trim().toUpperCase(Locale.ROOT);
        String q = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return jobRepository.findAllByOrderByCreatedAtDesc().stream()
            .filter(j -> "ALL".equals(sf) || sf.isEmpty() || j.getStatus().name().equals(sf))
            .filter(j -> q.isEmpty()
                || j.getTitle().toLowerCase(Locale.ROOT).contains(q)
                || j.getCompany().getName().toLowerCase(Locale.ROOT).contains(q)
                || j.getLocation().toLowerCase(Locale.ROOT).contains(q))
            .toList();
    }

    @Transactional
    public void updateJobStatus(String jobId, JobStatus status) {
        Job job = jobRepository.findById(jobId).orElseThrow(() -> new IllegalArgumentException("Job not found"));
        job.setStatus(status);
        jobRepository.save(job);
    }

    @Transactional
    public void deleteJob(String jobId) {
        jobRepository.deleteById(jobId);
    }
}
