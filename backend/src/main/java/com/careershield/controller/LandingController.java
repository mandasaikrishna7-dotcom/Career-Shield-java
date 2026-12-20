package com.careershield.controller;

import com.careershield.entity.JobStatus;
import com.careershield.entity.UserRole;
import com.careershield.repository.ApplicationRepository;
import com.careershield.repository.CompanyRepository;
import com.careershield.repository.JobRepository;
import com.careershield.repository.ResumeRepository;
import com.careershield.repository.UserRepository;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class LandingController {

    private final UserRepository userRepository;
    private final JobRepository jobRepository;
    private final ResumeRepository resumeRepository;
    private final ApplicationRepository applicationRepository;
    private final CompanyRepository companyRepository;

    public LandingController(
        UserRepository userRepository,
        JobRepository jobRepository,
        ResumeRepository resumeRepository,
        ApplicationRepository applicationRepository,
        CompanyRepository companyRepository
    ) {
        this.userRepository = userRepository;
        this.jobRepository = jobRepository;
        this.resumeRepository = resumeRepository;
        this.applicationRepository = applicationRepository;
        this.companyRepository = companyRepository;
    }

    @GetMapping("/")
    public String landing(Model model) {
        model.addAttribute("totalStudents", userRepository.countByRole(UserRole.STUDENT));
        model.addAttribute("totalRecruiters", userRepository.countByRole(UserRole.RECRUITER));
        model.addAttribute("activeJobs", jobRepository.countByStatus(JobStatus.ACTIVE));
        model.addAttribute("totalResumes", resumeRepository.count());
        model.addAttribute("totalApplications", applicationRepository.count());
        model.addAttribute("totalCompanies", companyRepository.count());
        return "index";
    }
}
