package com.careershield.controller;

import com.careershield.entity.Notification;
import com.careershield.entity.User;
import com.careershield.service.NotificationService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    public record NotificationDto(
        String id,
        String title,
        String message,
        String type,
        boolean read,
        String link,
        String createdAt
    ) {}

    @GetMapping
    public ResponseEntity<List<NotificationDto>> listUnread(@ModelAttribute(name = "currentUser", binding = false) User user) {
        if (user == null) {
            return ResponseEntity.status(401).build();
        }
        List<NotificationDto> items = notificationService.getUnreadNotifications(user.getId())
            .stream()
            .map(this::toDto)
            .toList();
        return ResponseEntity.ok(items);
    }

    @PostMapping("/read")
    public ResponseEntity<Map<String, Object>> markRead(@ModelAttribute(name = "currentUser", binding = false) User user,
                                                        @RequestParam String id) {
        if (user == null) {
            return ResponseEntity.status(401).build();
        }
        notificationService.markAsRead(id, user.getId());
        int remaining = notificationService.getUnreadNotifications(user.getId()).size();
        return ResponseEntity.ok(Map.of("ok", true, "unreadCount", remaining));
    }

    @PostMapping("/read-all")
    public ResponseEntity<Map<String, Object>> markAllRead(@ModelAttribute(name = "currentUser", binding = false) User user) {
        if (user == null) {
            return ResponseEntity.status(401).build();
        }
        notificationService.markAllAsRead(user.getId());
        return ResponseEntity.ok(Map.of("ok", true, "unreadCount", 0));
    }

    private NotificationDto toDto(Notification n) {
        return new NotificationDto(
            n.getId(),
            n.getTitle(),
            n.getMessage(),
            n.getType(),
            n.isRead(),
            n.getLink(),
            n.getCreatedAt() != null ? n.getCreatedAt().toString() : ""
        );
    }
}
