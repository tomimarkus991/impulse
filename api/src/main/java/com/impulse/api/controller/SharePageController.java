package com.impulse.api.controller;

import com.impulse.api.service.ShareService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import java.util.Locale;

/**
 * The link people send: opens the app on the share code through its URL scheme, and otherwise
 * explains what Impulse is. Universal / app links are a later improvement.
 */
@RestController
@RequiredArgsConstructor
public class SharePageController {
    private final ShareService shareService;

    @Value("${app.share.scheme:project-impulse}")
    private String scheme;

    @GetMapping(value = "/s/{code}", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> page(@PathVariable String code) {
        String normal = code.toLowerCase(Locale.ROOT);
        return shareService.find(normal)
                .map(pkg -> ResponseEntity.ok(found(normal, pkg.path("preset").path("title").asString(""),
                        pkg.path("sender").asString(null))))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(page(
                        "Workout not found",
                        "<h1>This workout link doesn't work</h1>"
                                + "<p>The workout may have been removed. Ask the sender for a new link.</p>",
                        "")));
    }

    private String found(String code, String title, String sender) {
        // The code is from our own alphabet, but escape it anyway: it came from the URL
        String appUrl = HtmlUtils.htmlEscape(scheme + "://share/" + code);
        String from = sender != null ? " from " + HtmlUtils.htmlEscape(sender) : "";
        return page(
                HtmlUtils.htmlEscape(title) + " – Impulse",
                "<h1>" + HtmlUtils.htmlEscape(title) + "</h1>"
                        + "<p>A workout" + from + " for Impulse, a workout planner and log.</p>"
                        + "<p><a class=\"button\" href=\"" + appUrl + "\">Open in Impulse</a></p>"
                        + "<p>Nothing happens? Install Impulse, then open this link again, or choose "
                        + "<b>Add from code</b> in Presets and type <code>" + HtmlUtils.htmlEscape(code) + "</code>.</p>",
                "<script>location.href = \"" + appUrl + "\";</script>");
    }

    private static String page(String title, String body, String script) {
        return """
                <!doctype html>
                <html lang="en">
                <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>%s</title>
                <style>
                body { font-family: system-ui, sans-serif; max-width: 28rem; margin: 3rem auto; padding: 0 1rem; line-height: 1.5; }
                .button { display: inline-block; padding: .75rem 1.25rem; border-radius: .75rem; background: #312e81; color: #fff; text-decoration: none; font-weight: 600; }
                code { font-size: 1.1em; }
                </style>
                </head>
                <body>
                %s
                %s
                </body>
                </html>
                """.formatted(title, body, script);
    }
}
