package com.soores.notifications.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Push notifications (Firebase Cloud Messaging) and the Subscribe button. Signed-in users only. The token travels in
// the body, not the address, so it stays out of access logs.
@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private static final String TOKEN = "[A-Za-z0-9_:\\-]+"; // what Firebase registration tokens are made of
    private static final java.util.regex.Pattern SUBJECT_ID = java.util.regex.Pattern.compile("[0-9A-Za-z]{1,26}");

    record RegisterDeviceRequest(
            @Schema(description = "The browser's Firebase Cloud Messaging registration token")
            @NotBlank @Size(max = 4096) @Pattern(regexp = TOKEN) String token,
            @Schema(description = "The language its notifications are written in", allowableValues = {"en", "fr", "ar"})
            @NotBlank @Pattern(regexp = "en|fr|ar") String locale) {}

    record RemoveDeviceRequest(@NotBlank @Size(max = 4096) @Pattern(regexp = TOKEN) String token) {}

    record SubscriptionsResponse(@Schema(requiredMode = REQUIRED) List<String> subjectIds) {}

    private final DeviceStore devices;
    private final Subscriptions subscriptions;

    public NotificationController(DeviceStore devices, Subscriptions subscriptions) {
        this.devices = devices;
        this.subscriptions = subscriptions;
    }

    // Turning notifications on in this browser, and again whenever the site starts with them on (the token can change).
    @PutMapping("/devices")
    @Operation(operationId = "registerPushDevice")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void register(@Valid @RequestBody RegisterDeviceRequest request) {
        devices.register(request.token(), CurrentUser.id(), request.locale());
    }

    // Turning them off in this browser, and signing out of it.
    @PostMapping("/devices/remove")
    @Operation(operationId = "removePushDevice")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@Valid @RequestBody RemoveDeviceRequest request) {
        devices.remove(request.token(), CurrentUser.id());
    }

    @GetMapping("/subscriptions")
    @Operation(operationId = "listSubscriptions")
    public SubscriptionsResponse subscriptions() {
        return new SubscriptionsResponse(subscriptions.of(CurrentUser.id()));
    }

    @PutMapping("/subscriptions/{subjectId}")
    @Operation(operationId = "subscribeToSubject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(@PathVariable String subjectId) {
        subscriptions.add(CurrentUser.id(), checked(subjectId));
    }

    @DeleteMapping("/subscriptions/{subjectId}")
    @Operation(operationId = "unsubscribeFromSubject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@PathVariable String subjectId) {
        subscriptions.remove(CurrentUser.id(), checked(subjectId));
    }

    private static String checked(String subjectId) {
        if (!SUBJECT_ID.matcher(subjectId).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Not a subject id");
        }
        return subjectId;
    }
}
