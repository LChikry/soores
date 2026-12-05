package com.soores.notifications.internal;

import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import org.springframework.context.MessageSource;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

// Puts a notice in each of the users' browsers, in that browser's language. On its own thread (@Async): the stream
// consumer moves on at once, whatever Firebase does.
@Component
class Notifier {

    private final DeviceStore devices;
    private final PushSender sender;
    private final MessageSource messages;

    Notifier(DeviceStore devices, PushSender sender, MessageSource messages) {
        this.devices = devices;
        this.sender = sender;
        this.messages = messages;
    }

    @Async
    public void notify(Collection<String> userIds, Notice notice) {
        for (DeviceStore.Device device : devices.of(userIds)) {
            Locale locale = Locale.forLanguageTag(device.locale());
            Object[] args = notice.args().stream()
                    .map(a -> a instanceof Notice.Key key ? messages.getMessage(key.key(), null, key.key(), locale) : a)
                    .toArray();
            String title = messages.getMessage(notice.kind() + ".title", args, locale);
            String body = notice.body() != null ? notice.body()
                    : messages.getMessage(notice.kind() + ".body", args, "", locale);
            Map<String, String> data = Map.of("title", title, "body", body,
                    "url", "/" + device.locale() + notice.path(), "tag", notice.tag(), "lang", device.locale());
            if (sender.send(device.token(), data) == PushSender.Result.GONE) {
                devices.forget(device.token());
            }
        }
    }
}
