package com.soores.comments.internal;

import org.springframework.data.jpa.repository.JpaRepository;

interface CommentViewRepository extends JpaRepository<CommentView, String> {
}
