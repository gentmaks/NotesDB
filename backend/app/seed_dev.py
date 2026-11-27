"""Create the deterministic local actor and course used by development routes."""

from __future__ import annotations

from sqlalchemy import select

from app.config import get_settings
from app.database import get_session_factory
from app.models import Course, Enrollment, User


DEVELOPMENT_COURSE_CODE = "NOTES101"
DEVELOPMENT_COURSE_TERM = "development"


def seed_development_data() -> tuple[User, Course]:
    """Create or reuse the development professor, course, and enrollment."""
    settings = get_settings()
    if not settings.is_development:
        raise RuntimeError("development fixtures can only be seeded when APP_ENV=development")
    if not settings.dev_actor_email:
        raise RuntimeError("DEV_ACTOR_EMAIL must be set to seed development fixtures")

    session = get_session_factory()()
    try:
        actor = session.scalar(select(User).where(User.email == settings.dev_actor_email))
        if actor is None:
            actor = User(
                name="Development Professor",
                email=settings.dev_actor_email,
                role="professor",
            )
            session.add(actor)
            session.flush()
        elif actor.role != "professor":
            actor.role = "professor"

        course = session.scalar(
            select(Course).where(
                Course.code == DEVELOPMENT_COURSE_CODE,
                Course.term == DEVELOPMENT_COURSE_TERM,
            )
        )
        if course is None:
            course = Course(
                code=DEVELOPMENT_COURSE_CODE,
                title="NotesDB Development Course",
                term=DEVELOPMENT_COURSE_TERM,
                owner_professor_id=actor.id,
            )
            session.add(course)
            session.flush()

        enrollment = session.get(Enrollment, (actor.id, course.id))
        if enrollment is None:
            session.add(Enrollment(user_id=actor.id, course_id=course.id))

        session.commit()
        return actor, course
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def main() -> None:
    actor, course = seed_development_data()
    print(
        "Development fixtures ready: "
        f"actor={actor.email} (id={actor.id}), course={course.code} "
        f"{course.term} (id={course.id})"
    )


if __name__ == "__main__":
    main()
