"""
Management command to seed DegreeRequirements data from the AURAK catalog.

Run:
    python manage.py seed_degree_requirements
    python manage.py seed_degree_requirements --major CS   # only CS
    python manage.py seed_degree_requirements --update     # overwrite existing

Currently seeded majors: CS
"""

from django.core.management.base import BaseCommand
from graduation.models import DegreeRequirements


# ── CS – Computer Science ─────────────────────────────────────────────────────
CS_DATA = dict(
    major="CS",
    major_display="Computer Science",
    total_credits_required=127,
    categories=[
        {
            # 1 – University General Education Requirements – 32 credits
            "label": "University General Education Requirements",
            "type": "gen_ed",
            "required_credits": 32,
            "placeholder_credits": 6,   # Social & Behavioral Sciences (3) + Natural Sciences (3)
            "courses": [
                "ARAB 101", "ARAB 110",   # Arabic Language (OR)
                "ENGL 101",               # Composition
                "CSCI 112",               # Intro to Computer Programming
                "CSCI 113",               # Intro to Computer Programming Lab
                "UNIV 100",               # University First-Year Transition
                "UNIV 200",               # Innovation, Entrepreneurship & Sustainability
                "PHIL 100", "ENGL 200",   # Critical Thinking / Advanced Composition (OR)
                "MEST 100",               # Introduction to Islam in World Culture
                "UAES 200",               # Survey of UAE Studies
                "MATH 113",               # Calculus I
                # Social/Behavioral Sciences (3 cr) and Natural Sciences (3 cr)
                # are open slots → covered by placeholder_credits above
            ],
        },
        {
            # 2 – School of Engineering Requirements – 26 credits
            "label": "School of Engineering Requirements",
            "type": "school_req",
            "required_credits": 26,
            "courses": [
                "PHYS 110",   # University Physics I          (3)
                "PHYS 111",   # University Physics I Lab      (1)
                "MATH 114",   # Calculus II                   (3)
                "MATH 213",   # Calculus III                  (3)
                "PHYS 220",   # University Physics II         (3)
                "PHYS 221",   # University Physics II Lab     (1)
                "MATH 203",   # Linear Algebra                (3)
                "ENGR 200",   # Engineering Statistics        (3)
                "CSCI 390",   # Internship 1                  (3)
                "CSCI 391",   # Internship 2                  (3)
            ],
        },
        {
            # 3 – CS Program Requirements – 63 credits (Core 57 + Tech Electives 6)
            "label": "CS Program Requirements",
            "type": "major_core",
            "required_credits": 63,
            "courses": [
                # Core Courses (57 cr)
                "CSCI 104",   # Introduction to Computing         (3)
                "CSCI 211",   # Object Oriented                   (3)
                "MATH 225",   # Discrete Mathematics              (3)
                "CSCI 215",   # Data Structures                   (3)
                "CSCI 232",   # Computer Organization             (3)
                "CSAI 350",   # Introduction to Artificial Intell.(3)
                "CSCI 315",   # Design and Analysis of Algorithms (3)
                "CSCI 326",   # Database Systems                  (3)
                "CSCI 312",   # Operating Systems                 (3)
                "CSCI 372",   # Compiler Design                   (3)
                "CSCI 388",   # Programming Languages             (3)
                "CENG 335",   # Computer Architecture             (3)
                "CENG 336",   # Computer Architecture Lab         (1)
                "EEEN 331",   # Digital Systems Design            (3)
                "EEEN 332",   # Digital Systems Design Lab        (1)
                "CENG 411",   # Software Engineering              (3)
                "CSCI 462",   # Data Communications               (3)
                "CSCI 463",   # Data Communications Lab           (1)
                "CENG 461",   # Network Security                  (3)
                "CSCI 492",   # Senior Design Project I           (2)
                "CSCI 493",   # Senior Design Project II          (4)
            ],
            "tech_elective_pool": [
                # Students pick 6 credits from this pool
                "CENG 437",   # Introduction to Robotics          (3)
                "CSCI 411",   # Computer Graphics                 (3)
                "CSCI 412",   # Computer Graphics Lab             (1)
                "CSCI 415",   # Introduction to Parallel Comp.    (3)
                "CSCI 416",   # Human Computer Interaction        (3)
                "CENG 435",   # Parallel Computer Architecture    (3)
                "ECEN 481",   # Concepts of Multimedia            (3)
                "CENG 401",   # Network Servers                   (3)
                "CSCI 450",   # Information Security              (3)
                "CSCI 499",   # Special Topics in Computing       (3)
                "ENGR 399",   # Undergraduate Research            (3)
                "MEPM 533",   # Information Systems for Mgmt.     (3)
                "MEPM 511",   # Project Management                (3)
            ],
            "tech_elective_cap": 6,
        },
        {
            # 4 – Free Electives – 6 credits
            "label": "Free Electives",
            "type": "free_elective",
            "required_credits": 6,
            "courses": [],
        },
    ],
)

# ── Registry ─────────────────────────────────────────────────────────────────
ALL_MAJORS = {
    "CS": CS_DATA,
    # Add CE, SE here when catalog data is available
}


class Command(BaseCommand):
    help = "Seed DegreeRequirements data from the AURAK catalog."

    def add_arguments(self, parser):
        parser.add_argument(
            "--major",
            type=str,
            help="Only seed data for a specific major code (e.g. CS). Defaults to all.",
        )
        parser.add_argument(
            "--update",
            action="store_true",
            help="Overwrite existing records (default: skip if already exists).",
        )

    def handle(self, *args, **options):
        target = options.get("major")
        update = options.get("update", False)

        majors_to_seed = (
            {target: ALL_MAJORS[target]} if target and target in ALL_MAJORS
            else ALL_MAJORS
        )

        if target and target not in ALL_MAJORS:
            self.stderr.write(
                self.style.ERROR(
                    f"Major '{target}' not found in seed data. "
                    f"Available: {list(ALL_MAJORS.keys())}"
                )
            )
            return

        for code, data in majors_to_seed.items():
            exists = DegreeRequirements.objects.filter(major=code).exists()

            if exists and not update:
                self.stdout.write(
                    self.style.WARNING(
                        f"Skipping {code} – already exists. Use --update to overwrite."
                    )
                )
                continue

            obj, created = DegreeRequirements.objects.update_or_create(
                major=code,
                defaults=data,
            )
            action = "Created" if created else "Updated"
            self.stdout.write(
                self.style.SUCCESS(
                    f"{action} degree requirements for {code} – {obj.major_display} "
                    f"({obj.total_credits_required} cr)"
                )
            )
