"""WSGI entry point for the YantraVE backend API.

Used by production WSGI servers (gunicorn) to serve the Flask application.
"""

import sys
import os

# Ensure the project root is on the path when gunicorn changes directory.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.api.app import create_app

app = create_app()
