package com.soores.curation.internal;

import static io.swagger.v3.oas.annotations.media.Schema.RequiredMode.REQUIRED;

import com.soores.shared.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

// "My stuff": the signed-in user's guide and path drafts, last edited first. Resource drafts stay on
// GET /resources-drafts; published content comes from GET /contents?contributorId=...
@RestController
public class MyDraftsController {
    record DraftItem(@Schema(requiredMode = REQUIRED) RefType type, @Schema(requiredMode = REQUIRED) String id,
                     String title, @Schema(requiredMode = REQUIRED) Instant updatedAt) {}

    private final GuideRepository guides;
    private final PathRepository paths;

    MyDraftsController(GuideRepository guides, PathRepository paths) {
        this.guides = guides;
        this.paths = paths;
    }

    @GetMapping("/api/v1/me/drafts")
    @Operation(operationId = "listMyDrafts", summary = "The signed-in user's guide and path drafts")
    @Transactional(readOnly = true)
    public List<DraftItem> drafts() {
        String me = CurrentUser.id();
        List<DraftItem> items = new ArrayList<>();
        guides.findByAuthorIdAndStatusOrderByUpdatedAtDesc(me, CurationStatus.DRAFT)
                .forEach(g -> items.add(new DraftItem(RefType.GUIDE, g.getId(), g.getTitle(), g.getUpdatedAt())));
        paths.findByAuthorIdAndStatusOrderByUpdatedAtDesc(me, CurationStatus.DRAFT)
                .forEach(p -> items.add(new DraftItem(RefType.PATH, p.getId(), p.getTitle(), p.getUpdatedAt())));
        items.sort(Comparator.comparing(DraftItem::updatedAt).reversed());
        return items;
    }
}
