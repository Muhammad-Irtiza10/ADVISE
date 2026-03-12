"""
Management command to seed DegreeRequirements data from the AURAK catalog.

Run:
    python manage.py seed_degree_requirements
    python manage.py seed_degree_requirements --major CS     # only CS
    python manage.py seed_degree_requirements --major CE     # only CE
    python manage.py seed_degree_requirements --major ME     # only ME
    python manage.py seed_degree_requirements --update       # overwrite existing

Currently seeded majors: CS, CE, ME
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


# ── CE – Computer Engineering ─────────────────────────────────────────────────
CE_DATA = dict(
    major="CE",
    major_display="Computer Engineering",
    total_credits_required=132,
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
            # 2 – School of Engineering Requirements – 32 credits
            "label": "School of Engineering Requirements",
            "type": "school_req",
            "required_credits": 32,
            "courses": [
                "ENGR 107",   # Introduction to Engineering          (2)
                "PHYS 110",   # University Physics I                 (3)
                "PHYS 111",   # University Physics I Lab             (1)
                "MATH 114",   # Calculus II                          (3)
                "MATH 213",   # Calculus III                         (3)
                "MATH 214",   # Elementary Differential Equations    (3)
                "MATH 203",   # Linear Algebra                       (3)
                "PHYS 220",   # University Physics II                (3)
                "PHYS 221",   # University Physics II Lab            (1)
                "ENGR 200",   # Engineering Statistics               (3)
                "ECEN 450",   # Engineering Seminar                  (1)
                "ENGR 390",   # Internship 1                         (3)
                "ENGR 391",   # Internship 2                         (3)
            ],
        },
        {
            # 3 – CE Program Requirements – 68 credits (Core 62 + Tech Electives 6)
            "label": "CE Program Requirements",
            "type": "major_core",
            "required_credits": 68,
            "courses": [
                # Core Courses (62 cr)
                "CSCI 211",   # Object Oriented Programming              (3)
                "MATH 225",   # Discrete Mathematics                     (3)
                "CSCI 215",   # Data Structures and Algorithms           (3)
                "CSCI 312",   # Operating System Fundamentals            (3)
                "CENG 315",   # Microprocessors                          (3)
                "CENG 316",   # Microprocessors Lab                      (1)
                "CENG 335",   # Computer Architecture                    (3)
                "CENG 336",   # Computer Architecture Lab                (1)
                "CENG 401",   # Network Servers & Architecture           (3)
                "CENG 411",   # Software Engineering                     (3)
                "CENG 431",   # Embedded Systems Design                  (3)
                "CENG 432",   # Embedded Systems Design Lab              (1)
                "CSAI 350",   # Introduction to Artificial Intelligence  (3)
                "EEEN 220",   # Signal & Systems I                       (3)
                "EEEN 221",   # Signal & Systems I Lab                   (1)
                "EEEN 280",   # Electric Circuit Analysis I              (3)
                "EEEN 281",   # Electric Circuit Analysis I Lab          (1)
                "EEEN 331",   # Digital System Design                    (3)
                "EEEN 332",   # Digital System Design Lab                (1)
                "EEEN 333",   # Linear Electronics I                     (3)
                "EEEN 334",   # Linear Electronics I Lab                 (1)
                "CSCI 326",   # Database Systems                         (3)
                "CSCI 462",   # Data Communications and Computer Networks(3)
                "CSCI 463",   # Data Communications Lab                  (1)
                "CENG 492",   # Senior Design Project I                  (2)
                "CENG 493",   # Senior Design Project II                 (4)
            ],
            "tech_elective_pool": [
                # Students pick 6 credits from this pool
                # Note: CSAI 350 removed – it is already a required core course above;
                # listing it here would prevent it from ever counting as a tech elective.
                "CSAI 484",   # Internet of Things Systems               (3)
                "CSCI 415",   # Introduction to Parallel Programming     (3)
                "CSCI 450",   # Information Security and Privacy         (3)
                "CENG 435",   # Parallel Computer Architectures          (3)
                "CENG 437",   # Introduction to Robotics                 (3)
                "CSAI 487",   # Introduction to Robotics (alt. code)     (3)
                "CENG 461",   # Network Security                         (3)
                "CSCI 499",   # Special Topics in Computing              (3)
                "ECEN 431",   # Digital Circuit Design                   (3)
                "ECEN 481",   # Concepts of Multimedia Processing        (3)
                "ENGR 399",   # Undergraduate Research Project           (3)
                "MEPM 511",   # Project Management Fundamentals          (3)
                "MEPM 533",   # Information Systems for Project Management(3)
            ],
            "tech_elective_cap": 6,
        },
    ],
)

# ── MENG – Mechanical Engineering ────────────────────────────────────────────
MENG_DATA = dict(
    major="ME",
    major_display="Mechanical Engineering",
    total_credits_required=134,
    categories=[
        {
            # 1 – University General Education Requirements – 32 credits
            "label": "University General Education Requirements",
            "type": "gen_ed",
            "required_credits": 32,
            "courses": [
                "ARAB 101", "ARAB 110",   # Arabic Language and Culture (OR)              (3)
                "ENGL 101",               # Composition (Writing Intensive)                (3)
                "CSCI 112",               # Introduction to Computer Programming           (3)
                "CSCI 113",               # Introduction to Computer Programming Lab       (1)
                "UNIV 100",               # University First-Year Transition               (1)
                "UNIV 200",               # Innovation, Entrepreneurship & Sustainability  (3)
                "PHIL 100", "ENGL 200",   # Critical Thinking / Advanced Composition (OR)  (3)
                "MEST 100",               # Introduction to Islam in World Culture          (3)
                "ECON 103",               # Principles of Microeconomics                   (3)
                "UAES 200",               # Survey of United Arab Emirates Studies         (3)
                "MATH 113",               # Calculus I                                     (3)
                "CHEM 211",               # General Chemistry I                            (3)
            ],
        },
        {
            # 2 – School of Engineering Requirements – 32 credits
            "label": "School of Engineering Requirements",
            "type": "school_req",
            "required_credits": 32,
            "courses": [
                "ENGR 107",   # Introduction to Engineering                  (2)
                "PHYS 110",   # University Physics I                         (3)
                "PHYS 111",   # University Physics I Lab                     (1)
                "MATH 114",   # Calculus II                                  (3)
                "MATH 213",   # Calculus III                                 (3)
                "MATH 214",   # Elementary Differential Equations            (3)
                "MATH 203",   # Linear Algebra                               (3)
                "PHYS 220",   # University Physics II                        (3)
                "PHYS 221",   # University Physics II Lab                    (1)
                "ENGR 210",   # Sustainability in Engineering                (2)
                "ENGR 450",   # Engineering Seminar                          (1)
                "ENGR 390",   # Internship I                                 (3)
                "ENGR 391",   # Internship II                                (3)
                "CHEM 212",   # General Chemistry I Lab                      (1)
            ],
        },
        {
            # 3 – MENG Program Requirements – 70 credits (Core 64 + Tech Electives 6)
            "label": "MENG Program Requirements",
            "type": "major_core",
            "required_credits": 70,
            "courses": [
                # Core Courses (64 cr)
                "CIEN 211",   # Statics                                      (3)
                "CIEN 212",   # Mechanics of Materials                       (3)
                "CIEN 251",   # Fluid Mechanics                              (3)
                "CIEN 301",   # Numerical Analysis                           (3)
                "EEEN 280",   # Electric Circuits Analysis I                 (3)
                "EEEN 281",   # Electric Circuits Analysis I Lab             (1)
                "MENG 241",   # Engineering Materials                        (3)
                "MENG 242",   # Engineering Materials Lab                    (1)
                "ENGR 200",   # Engineering Statistics                       (3)
                "MENG 311|Manufacturing Processes",      # Manufacturing Processes  (3)
                "MENG 313",   # Manufacturing Processes Lab                  (1)
                "MENG 201",   # Mechanical Engineering Drawing               (3)
                "MENG 211",   # Thermodynamics I                             (3)
                "MENG 212",   # Thermodynamics II                            (3)
                "MENG 221",   # Dynamics                                     (3)
                "MENG 231",   # Engineering Measurements                     (2)
                "MENG 321|Vibration and Control",          # Vibration and Control    (3)
                "MENG 342",   # Fluid Mechanics Lab                          (1)
                "MENG 361",   # Heat Transfer                                (3)
                "MENG 362",   # Thermal Sciences Lab                         (1)
                "MENG 421",   # Theory of Machines                           (3)
                "MENG 451",   # Mechanical Design I                          (3)
                "MENG 452",   # Mechanical Design II                         (3)
                "MENG 491",   # Senior Design Project I                      (2)
                "MENG 492",   # Senior Design Project II                     (4)
            ],
            "tech_elective_pool": [
                # Students pick 6 credits from this pool
                "MENG 311|Internal Combustion Engines",  # Internal Combustion Engines  (3)
                "MENG 441",   # Turbo Machinery                              (3)
                "MENG 453",   # Computer Aided Design                        (3)
                "MENG 455",   # Finite Elements in Machine Design            (3)
                "MENG 461",   # HVAC and Refrigeration Systems               (3)
                "MENG 462",   # Design of Thermal System                     (3)
                "MENG 463",   # Energy Conversion and Management             (3)
                "MENG 493",   # Special Topics in Mechanical Engineering     (3)
                "MENG 321|Engineering Economy",          # Engineering Economy          (3)
                "ENGR 399",   # Undergraduate Research Project               (3)
                "EEEN 426",   # Renewable Energy Systems                     (3)
                "EEEN 451",   # Control Theory                               (3)
            ],
            "tech_elective_cap": 6,
        },
    ],
)


# ── Registry ─────────────────────────────────────────────────────────────────
ALL_MAJORS = {
    "CS": CS_DATA,
    "CE": CE_DATA,
    "ME": MENG_DATA,
    # Add SE here when catalog data is available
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
