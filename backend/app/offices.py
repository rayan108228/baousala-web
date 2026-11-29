"""
AUI offices that staff can belong to, and that Speak Up reports are sent to.
Names come from the AUI Student Handbook 2026-2027 and the Catalog 2025-2026.
A building is filled in only when a source confirms it (None = not confirmed yet).
"""

OFFICES = [
    {"key": "dining", "name": "Dining Services", "building": "3"},
    {"key": "housing", "name": "Housing Services & Residence Life", "building": "38"},
    {"key": "library", "name": "Mohammed VI Library", "building": "Library"},
    {"key": "registrar", "name": "Registrar Office", "building": None},
    {"key": "enrollment", "name": "Enrollment Office", "building": None},
    {"key": "business_office", "name": "Business Office", "building": None},
    {"key": "student_affairs", "name": "Office of Student Affairs", "building": "1"},
    {"key": "health_center", "name": "Health Center", "building": "26"},
    {"key": "counseling", "name": "Counseling Services", "building": "8B"},
    {"key": "security", "name": "Security & Safety", "building": "9"},
    {"key": "ccso", "name": "Community Care and Safety Office (CCSO)", "building": "7"},
    {"key": "its", "name": "Information Technology Services (Service Desk)", "building": "9"},
    {"key": "maintenance", "name": "Grounds and Maintenance", "building": None},
    {"key": "student_activities", "name": "Student Activities", "building": None},
    {"key": "oip", "name": "Office of International Programs (OIP)", "building": None},
    {"key": "employability", "name": "Employability & Entrepreneurship Office", "building": None},
    {"key": "sports", "name": "Sports & Athletics", "building": "Sports Complex"},
    {"key": "campus_store", "name": "Campus Store", "building": None},
    {"key": "oasp", "name": "Office of Academic Support and Progress (OASP)", "building": None},
    {"key": "sba", "name": "School of Business Administration", "building": None},
    {"key": "ssah", "name": "School of Social Sciences, Arts, and Humanities", "building": "8"},
    {"key": "sse", "name": "School of Science and Engineering", "building": "5"},
    {"key": "sga", "name": "Student Government Association (SGA)", "building": None},
]

OFFICE_KEYS = {o["key"] for o in OFFICES}
