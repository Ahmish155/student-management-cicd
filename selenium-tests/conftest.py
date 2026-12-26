"""Shared setup for the Selenium tests."""
import os

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.service import Service

BASE_URL = os.environ.get("BASE_URL", "http://student-app:3000")


@pytest.fixture
def browser():
    """Opens the application in a new headless browser for each test."""
    options = webdriver.ChromeOptions()
    options.binary_location = "/usr/bin/chromium"
    for argument in (
        "--headless=new",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--window-size=1280,900",
        "--user-data-dir=/tmp/chrome-profile",
    ):
        options.add_argument(argument)
    driver = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=options)
    driver.get(BASE_URL)
    yield driver
    driver.quit()
