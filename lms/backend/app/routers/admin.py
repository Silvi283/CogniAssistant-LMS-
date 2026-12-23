from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.models import (
    Chapter,
    Course,
    Enrollment,
    Quiz,
    QuizAttempt,
    User,
    UserRole,
)
from app.routers.auth import require_admin

router = APIRouter(prefix="/admin", tags=["admin"])


class ApprovalUpdate(BaseModel):
    is_approved: bool


def _role_str(role) -> str:
    return role.value if hasattr(role, "value") else str(role)


@router.get("/overview")
def get_admin_overview(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    users = db.query(User).all()
    total_users = len(users)
    total_students = sum(1 for u in users if _role_str(u.role).lower() == "student")
    approved_teachers = sum(
        1
        for u in users
        if _role_str(u.role).lower() == "teacher" and getattr(u, "is_approved", True)
    )
    pending_teachers = sum(
        1
        for u in users
        if _role_str(u.role).lower() == "teacher" and not getattr(u, "is_approved", True)
    )
    total_admins = sum(1 for u in users if _role_str(u.role).lower() == "admin")

    all_courses = db.query(Course).all()
    all_enrollments = db.query(Enrollment).all()
    student_ids = {u.id for u in users if _role_str(u.role).lower() == "student"}
    course_ids = {c.id for c in all_courses}

    unique_student_enrollments = {
        (e.student_id, e.course_id)
        for e in all_enrollments
        if e.student_id in student_ids and e.course_id in course_ids
    }
    enrolled_students_count = len({sid for sid, _ in unique_student_enrollments})

    total_courses = len(all_courses)
    total_chapters = db.query(Chapter).count()
    total_enrollments = len(all_enrollments)
    total_student_enrollments = len(unique_student_enrollments)
    total_quizzes = db.query(Quiz).count()
    attempts = db.query(QuizAttempt).all()
    total_attempts = len(attempts)
    avg_quiz_score = (
        round(sum(a.score for a in attempts) / total_attempts, 1)
        if total_attempts
        else 0.0
    )

    return {
        "total_users": total_users,
        "total_students": total_students,
        "enrolled_students_count": enrolled_students_count,
        "approved_teachers": approved_teachers,
        "pending_teachers": pending_teachers,
        "total_admins": total_admins,
        "total_courses": total_courses,
        "total_chapters": total_chapters,
        "total_enrollments": total_enrollments,
        "total_student_enrollments": total_student_enrollments,
        "total_quizzes": total_quizzes,
        "total_quiz_attempts": total_attempts,
        "platform_avg_quiz_score": avg_quiz_score,
        "llm_provider": settings.LLM_PROVIDER,
    }


@router.get("/teachers")
def get_teachers_with_classrooms(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Returns all teachers (approved and pending) along with the classrooms they
    created, the number of enrolled students in each classroom, and the list of
    those students.
    """
    users = db.query(User).order_by(User.created_at.desc()).all()
    courses = db.query(Course).order_by(Course.created_at.desc()).all()
    chapters = db.query(Chapter).all()
    enrollments = db.query(Enrollment).all()

    users_by_id = {u.id: u for u in users}
    student_ids = {u.id for u in users if _role_str(u.role).lower() == "student"}

    chapters_by_course: dict[str, int] = {}
    for ch in chapters:
        chapters_by_course[ch.course_id] = chapters_by_course.get(ch.course_id, 0) + 1

    # Deduplicate (course_id, student_id) keeping the earliest enrollment timestamp
    course_students: dict[str, dict[str, object]] = {}
    for e in enrollments:
        if e.student_id not in student_ids:
            continue
        bucket = course_students.setdefault(e.course_id, {})
        existing = bucket.get(e.student_id)
        if existing is None or (
            e.enrolled_at is not None
            and (getattr(existing, "enrolled_at", None) is None or e.enrolled_at < existing.enrolled_at)
        ):
            bucket[e.student_id] = e

    courses_by_owner: dict[str, list[Course]] = {}
    for c in courses:
        courses_by_owner.setdefault(c.owner_id, []).append(c)

    result = []
    for u in users:
        if _role_str(u.role).lower() != "teacher":
            continue

        teacher_courses = courses_by_owner.get(u.id, [])
        unique_students: set[str] = set()
        total_student_enrollments = 0
        classrooms_payload = []

        for c in teacher_courses:
            student_enroll_map = course_students.get(c.id, {})
            students_list = []
            for sid, enroll in student_enroll_map.items():
                student_user = users_by_id.get(sid)
                if not student_user:
                    continue
                unique_students.add(sid)
                students_list.append(
                    {
                        "id": str(student_user.id),
                        "name": student_user.name,
                        "email": student_user.email,
                        "enrolled_at": (
                            enroll.enrolled_at.isoformat()
                            if getattr(enroll, "enrolled_at", None)
                            else None
                        ),
                    }
                )
            students_list.sort(key=lambda s: (s["name"] or "").lower())
            total_student_enrollments += len(students_list)

            classrooms_payload.append(
                {
                    "id": str(c.id),
                    "title": c.title,
                    "description": c.description or "",
                    "code": c.code,
                    "chapters_count": chapters_by_course.get(c.id, 0),
                    "students_count": len(students_list),
                    "created_at": c.created_at.isoformat() if c.created_at else None,
                    "students": students_list,
                }
            )

        result.append(
            {
                "id": str(u.id),
                "name": u.name or "Teacher",
                "email": u.email,
                "is_approved": bool(getattr(u, "is_approved", True)),
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "classrooms_count": len(classrooms_payload),
                "total_students_enrollments": total_student_enrollments,
                "unique_students_count": len(unique_students),
                "classrooms": classrooms_payload,
            }
        )

    return result


@router.get("/students")
def get_students_with_classrooms(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    """
    Returns all students along with the distinct classrooms each student has
    joined, including the teacher/instructor details and join timestamp.
    """
    users = db.query(User).order_by(User.created_at.desc()).all()
    courses = db.query(Course).all()
    chapters = db.query(Chapter).all()
    enrollments = db.query(Enrollment).all()

    users_by_id = {u.id: u for u in users}
    courses_by_id = {c.id: c for c in courses}

    chapters_by_course: dict[str, int] = {}
    for ch in chapters:
        chapters_by_course[ch.course_id] = chapters_by_course.get(ch.course_id, 0) + 1

    # Deduplicate (student_id, course_id) keeping the earliest enrollment timestamp
    student_enrollments: dict[str, dict[str, object]] = {}
    for e in enrollments:
        if e.course_id not in courses_by_id:
            continue
        bucket = student_enrollments.setdefault(e.student_id, {})
        existing = bucket.get(e.course_id)
        if existing is None or (
            e.enrolled_at is not None
            and (getattr(existing, "enrolled_at", None) is None or e.enrolled_at < existing.enrolled_at)
        ):
            bucket[e.course_id] = e

    result = []
    for u in users:
        if _role_str(u.role).lower() != "student":
            continue

        enroll_map = student_enrollments.get(u.id, {})
        classrooms_payload = []
        for cid, enroll in enroll_map.items():
            course = courses_by_id.get(cid)
            if not course:
                continue
            teacher = users_by_id.get(course.owner_id)
            classrooms_payload.append(
                {
                    "id": str(course.id),
                    "title": course.title,
                    "description": course.description or "",
                    "code": course.code,
                    "teacher_id": str(teacher.id) if teacher else None,
                    "teacher_name": teacher.name if teacher else "Unknown",
                    "teacher_email": teacher.email if teacher else "",
                    "chapters_count": chapters_by_course.get(course.id, 0),
                    "enrolled_at": (
                        enroll.enrolled_at.isoformat()
                        if getattr(enroll, "enrolled_at", None)
                        else None
                    ),
                }
            )

        classrooms_payload.sort(key=lambda c: (c["title"] or "").lower())

        result.append(
            {
                "id": str(u.id),
                "name": u.name or "Student",
                "email": u.email,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "classrooms_count": len(classrooms_payload),
                "classrooms": classrooms_payload,
            }
        )

    return result


# Fetch all teacher accounts waiting for approval
@router.get("/pending-teachers")
def get_pending_teachers(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    pending = (
        db.query(User)
        .filter(
            (User.role == UserRole.TEACHER)
            | (User.role == "TEACHER")
            | (User.role == "teacher"),
            User.is_approved == False,  # noqa: E712
        )
        .order_by(User.created_at.desc())
        .all()
    )

    return [
        {
            "id": str(u.id),
            "name": getattr(u, "name", "") or "Teacher",
            "email": u.email,
            "role": _role_str(u.role),
            "created_at": u.created_at.isoformat() if u.created_at else None,
        }
        for u in pending
    ]


# Approve a pending teacher account
@router.post("/approve-teacher/{user_id}")
def approve_teacher(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Teacher request not found")

    user.is_approved = True
    db.commit()
    return {"message": f"Teacher {user.email} approved successfully."}


# Reject/Delete a teacher registration request
@router.delete("/reject-teacher/{user_id}")
def reject_teacher(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Teacher request not found")

    db.delete(user)
    db.commit()
    return {"message": f"Teacher request for {user.email} rejected."}


# List all users with basic activity counts
@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        role_val = _role_str(u.role).lower()
        courses_owned = db.query(Course).filter(Course.owner_id == u.id).count()
        enrollments_count = (
            db.query(Enrollment).filter(Enrollment.student_id == u.id).count()
        )
        result.append(
            {
                "id": str(u.id),
                "name": u.name,
                "email": u.email,
                "role": role_val,
                "is_approved": bool(getattr(u, "is_approved", True)),
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "courses_owned": courses_owned,
                "enrollments_count": enrollments_count,
            }
        )
    return result


# Approve or suspend a teacher account
@router.patch("/users/{user_id}/approval")
def update_user_approval(
    user_id: str,
    payload: ApprovalUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if _role_str(user.role).lower() == "admin":
        raise HTTPException(status_code=400, detail="Cannot modify admin approval status")

    user.is_approved = payload.is_approved
    db.commit()
    action = "approved" if payload.is_approved else "suspended"
    return {"message": f"Account {user.email} {action}."}


# Delete a non-admin user
@router.delete("/users/{user_id}")
def delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own admin account")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if _role_str(user.role).lower() == "admin":
        raise HTTPException(status_code=400, detail="Cannot delete another admin account")

    db.delete(user)
    db.commit()
    return {"message": f"User {user.email} deleted."}


# List all courses across the platform
@router.get("/courses")
def list_all_courses(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    courses = db.query(Course).order_by(Course.created_at.desc()).all()
    result = []
    for c in courses:
        owner = db.query(User).filter(User.id == c.owner_id).first()
        chapters_count = db.query(Chapter).filter(Chapter.course_id == c.id).count()
        enrollments_count = (
            db.query(Enrollment).filter(Enrollment.course_id == c.id).count()
        )
        result.append(
            {
                "id": str(c.id),
                "title": c.title,
                "description": c.description or "",
                "code": c.code,
                "instructor_name": owner.name if owner else "Unknown",
                "instructor_email": owner.email if owner else "",
                "chapters_count": chapters_count,
                "enrollments_count": enrollments_count,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
        )
    return result


# Delete a course across the platform
@router.delete("/courses/{course_id}")
def admin_delete_course(
    course_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    title = course.title
    db.delete(course)
    db.commit()
    return {"message": f"Course '{title}' deleted."}