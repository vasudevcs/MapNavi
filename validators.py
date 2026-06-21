"""Shared utility functions."""

import re


def validate_email(email: str) -> bool:
    return bool(re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email or ''))


def validate_password(password: str) -> bool:
    if not password or len(password) < 8:
        return False
    return (any(c.isupper() for c in password) and
            any(c.islower() for c in password) and
            any(c.isdigit() for c in password))
