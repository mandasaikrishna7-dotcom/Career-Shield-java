package com.careershield.service;

import com.careershield.entity.*;
import com.careershield.repository.CompanyRepository;
import com.careershield.repository.RecruiterProfileRepository;
import com.careershield.repository.StudentProfileRepository;
import com.careershield.repository.UserRepository;
import com.careershield.security.PendingOAuthUser;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final StudentProfileRepository studentProfileRepository;
    private final CompanyRepository companyRepository;
    private final RecruiterProfileRepository recruiterProfileRepository;
    private final NotificationService notificationService;
    private final PasswordEncoder passwordEncoder;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    public AuthService(
        UserRepository userRepository,
        StudentProfileRepository studentProfileRepository,
        CompanyRepository companyRepository,
        RecruiterProfileRepository recruiterProfileRepository,
        NotificationService notificationService,
        PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.studentProfileRepository = studentProfileRepository;
        this.companyRepository = companyRepository;
        this.recruiterProfileRepository = recruiterProfileRepository;
        this.notificationService = notificationService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User registerStudent(
        String fullName,
        String email,
        String rawPassword,
        String university,
        String degree,
        String major,
        Integer graduationYear,
        String targetRole
    ) {
        String normalizedEmail = (email == null ? "" : email.trim().toLowerCase());
        if (normalizedEmail.isEmpty() || fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Full name and email are required.");
        }
        if (rawPassword == null || rawPassword.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters long.");
        }
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        User user = new User();
        user.setFullName(fullName.trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(UserRole.STUDENT);
        user.setActive(true);
        user = userRepository.save(user);

        StudentProfile profile = new StudentProfile();
        profile.setUser(user);
        profile.setUniversity(university == null || university.isBlank() ? "University" : university.trim());
        profile.setDegree(degree == null || degree.isBlank() ? "Bachelor of Science" : degree.trim());
        profile.setMajor(major == null || major.isBlank() ? "Computer Science" : major.trim());
        profile.setGraduationYear(graduationYear != null ? graduationYear : 2026);
        profile.setTargetRole(targetRole == null || targetRole.isBlank() ? "Full Stack Developer" : targetRole.trim());
        profile.setEducationDetails(List.of(Map.of(
            "institution", profile.getUniversity(),
            "degree", profile.getDegree(),
            "period", "Graduating " + profile.getGraduationYear(),
            "gpa", ""
        )));
        studentProfileRepository.save(profile);

        notificationService.createNotification(
            user,
            "Welcome to Career Shield!",
            "Upload your resume or complete your skills profile to unlock tailored job matches.",
            "INFO",
            "/student/resume"
        );
        return user;
    }

    @Transactional
    public User registerRecruiter(
        String fullName,
        String email,
        String rawPassword,
        String jobTitle,
        String companyName,
        String industry,
        String companyLocation,
        String companyWebsite
    ) {
        String normalizedEmail = (email == null ? "" : email.trim().toLowerCase());
        if (normalizedEmail.isEmpty() || fullName == null || fullName.isBlank() || companyName == null || companyName.isBlank()) {
            throw new IllegalArgumentException("Full name, email, and company name are required.");
        }
        if (rawPassword == null || rawPassword.length() < 8) {
            throw new IllegalArgumentException("Password must be at least 8 characters long.");
        }
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        Company company = companyRepository.findByNameIgnoreCase(companyName.trim()).orElseGet(() -> {
            Company c = new Company();
            c.setName(companyName.trim());
            c.setIndustry(industry == null || industry.isBlank() ? "Technology" : industry.trim());
            c.setLocation(companyLocation == null || companyLocation.isBlank() ? "Remote" : companyLocation.trim());
            c.setWebsite(companyWebsite == null || companyWebsite.isBlank() ? null : companyWebsite.trim());
            return companyRepository.save(c);
        });

        User user = new User();
        user.setFullName(fullName.trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(UserRole.RECRUITER);
        user.setActive(true);
        user = userRepository.save(user);

        RecruiterProfile rp = new RecruiterProfile();
        rp.setUser(user);
        rp.setCompany(company);
        rp.setJobTitle(jobTitle.trim());
        rp.setVerified(true);
        recruiterProfileRepository.save(rp);

        notificationService.createNotification(
            user,
            "Recruiter Workspace Ready",
            "Your account for " + company.getName() + " is active. Post your first job opening to start matching candidates.",
            "INFO",
            "/recruiter/jobs/new"
        );
        return user;
    }

    @Transactional
    public User completeGoogleRegistration(
        PendingOAuthUser pending,
        UserRole requestedRole,
        String university,
        String degree,
        String major,
        Integer graduationYear,
        String targetRole,
        String jobTitle,
        String companyName,
        String industry,
        String companyLocation,
        String companyWebsite
    ) {
        if (pending == null || pending.email() == null || pending.email().isBlank() || pending.sub() == null || pending.sub().isBlank()) {
            throw new IllegalArgumentException("Google authentication session expired. Please sign in with Google again.");
        }
        if (requestedRole == null || requestedRole == UserRole.ADMIN) {
            throw new IllegalArgumentException("Google sign-up is restricted to Student or Recruiter roles only.");
        }

        String normalizedEmail = pending.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByProviderSubject(pending.sub()).isPresent()
            || userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new IllegalArgumentException("An account with this verified Google identity already exists. Please sign in again.");
        }

        byte[] randomBytes = new byte[32];
        SECURE_RANDOM.nextBytes(randomBytes);
        String unusableSecret = Base64.getEncoder().encodeToString(randomBytes);

        User user = new User();
        user.setFullName((pending.fullName() == null || pending.fullName().isBlank()) ? "Career Shield User" : pending.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(unusableSecret));
        user.setRole(requestedRole);
        user.setActive(true);
        user.setAuthProvider("GOOGLE");
        user.setProviderSubject(pending.sub().trim());
        user = userRepository.save(user);

        if (requestedRole == UserRole.STUDENT) {
            StudentProfile profile = new StudentProfile();
            profile.setUser(user);
            profile.setUniversity(university == null || university.isBlank() ? "University" : university.trim());
            profile.setDegree(degree == null || degree.isBlank() ? "Bachelor of Science" : degree.trim());
            profile.setMajor(major == null || major.isBlank() ? "Computer Science" : major.trim());
            profile.setGraduationYear(graduationYear != null ? graduationYear : 2026);
            profile.setTargetRole(targetRole == null || targetRole.isBlank() ? "Full Stack Developer" : targetRole.trim());
            profile.setEducationDetails(List.of(Map.of(
                "institution", profile.getUniversity(),
                "degree", profile.getDegree(),
                "period", "Graduating " + profile.getGraduationYear(),
                "gpa", ""
            )));
            studentProfileRepository.save(profile);

            notificationService.createNotification(
                user,
                "Welcome to Career Shield!",
                "Your Google Student account is ready. Upload your resume to unlock tailored AI job matches.",
                "INFO",
                "/student/resume"
            );
        } else {
            if (companyName == null || companyName.isBlank() || jobTitle == null || jobTitle.isBlank()) {
                throw new IllegalArgumentException("Job title and company name are required for recruiter accounts.");
            }
            Company company = companyRepository.findByNameIgnoreCase(companyName.trim()).orElseGet(() -> {
                Company c = new Company();
                c.setName(companyName.trim());
                c.setIndustry(industry == null || industry.isBlank() ? "Technology" : industry.trim());
                c.setLocation(companyLocation == null || companyLocation.isBlank() ? "Remote" : companyLocation.trim());
                c.setWebsite(companyWebsite == null || companyWebsite.isBlank() ? null : companyWebsite.trim());
                return companyRepository.save(c);
            });

            RecruiterProfile rp = new RecruiterProfile();
            rp.setUser(user);
            rp.setCompany(company);
            rp.setJobTitle(jobTitle.trim());
            rp.setVerified(true);
            recruiterProfileRepository.save(rp);

            notificationService.createNotification(
                user,
                "Recruiter Workspace Ready",
                "Your Google Recruiter account for " + company.getName() + " is active.",
                "INFO",
                "/recruiter/jobs/new"
            );
        }
        return user;
    }
}
