"""Selenium tests for the deployed Student Management System."""
import uuid

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

WAIT_SECONDS = 15


def wait(browser):
    return WebDriverWait(browser, WAIT_SECONDS)


def row_xpath(roll_no):
    return f"//tbody[@id='rows']/tr[td[text()='{roll_no}']]"


def message_is(browser, text):
    wait(browser).until(EC.text_to_be_present_in_element((By.ID, "message"), text))


def add_student(browser, roll_no, name="Selenium Student"):
    values = {
        "roll_no": roll_no,
        "name": name,
        "email": "selenium@example.com",
        "course": "DevOps",
    }
    for field, value in values.items():
        box = browser.find_element(By.NAME, field)
        box.clear()
        box.send_keys(value)
    browser.find_element(By.CSS_SELECTOR, "#form button").click()


def delete_student(browser, roll_no):
    row = wait(browser).until(
        EC.presence_of_element_located((By.XPATH, row_xpath(roll_no))))
    row.find_element(By.TAG_NAME, "button").click()
    wait(browser).until(EC.alert_is_present()).accept()
    wait(browser).until(
        EC.invisibility_of_element_located((By.XPATH, row_xpath(roll_no))))


@pytest.fixture
def roll_no():
    """A new roll number, so that repeated runs do not affect each other."""
    return f"SEL-{uuid.uuid4().hex[:8]}"


def test_page_loads(browser):
    """The page opens and has finished loading data from the server."""
    assert browser.title == "Student Management System"
    wait(browser).until(lambda b: b.find_element(By.ID, "count").text.startswith("("))
    assert browser.find_element(By.ID, "form").is_displayed()


def test_student_is_saved_in_database(browser, roll_no):
    """A new student is still listed after the page is loaded again."""
    add_student(browser, roll_no, "Saved Student")
    message_is(browser, "Saved Student was added.")
    browser.refresh()
    row = wait(browser).until(
        EC.presence_of_element_located((By.XPATH, row_xpath(roll_no))))
    assert "Saved Student" in row.text
    delete_student(browser, roll_no)


def test_student_can_be_deleted(browser, roll_no):
    """A deleted student does not come back after the page is loaded again."""
    add_student(browser, roll_no)
    message_is(browser, "was added.")
    delete_student(browser, roll_no)
    message_is(browser, "was deleted.")
    browser.refresh()
    wait(browser).until(lambda b: b.find_element(By.ID, "count").text.startswith("("))
    assert not browser.find_elements(By.XPATH, row_xpath(roll_no))


def test_duplicate_roll_number_is_rejected(browser, roll_no):
    """The second student with the same roll number is refused."""
    add_student(browser, roll_no)
    message_is(browser, "was added.")
    add_student(browser, roll_no, "Second Student")
    message_is(browser, "This roll number already exists")
    assert len(browser.find_elements(By.XPATH, row_xpath(roll_no))) == 1
    browser.refresh()
    delete_student(browser, roll_no)
