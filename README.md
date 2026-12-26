# Student Management System with a Jenkins CI/CD pipeline

A small Node.js and MySQL application. Jenkins runs the pipeline in `Jenkinsfile`
after every push to this repository.

| Stage | What it does |
|---|---|
| Code Linting | Checks the JavaScript with ESLint and shows the result in Jenkins |
| Code Build | Creates the minified `dist` folder |
| Containerized Deployment | Builds the image, then runs the application and MySQL in separate containers |
| Containerized Selenium Testing | Runs four browser tests in their own container and saves `report.xml` |
| Email notification | Sends the result with `report.xml` attached, for passed and failed builds |

## Folders

- `app/`: application source, ESLint rules, build script and Dockerfile
- `selenium-tests/`: Selenium test cases and their Dockerfile
- `infra/setup-ec2.sh`: installs Java, Jenkins and the plugins on Amazon Linux 2023

## Settings needed in Jenkins

- A username and password credential with the ID `student-db`, used for MySQL
- SMTP server and default recipients under *Manage Jenkins > System > Extended E-mail Notification*
- A Pipeline job that reads `Jenkinsfile` from this repository, with the GitHub hook trigger

No passwords are stored in this repository.

## Automatic builds

A GitHub webhook sends every push to `http://<server>:9012/github-webhook/`. Jenkins then
starts the `student-management-pipeline` job for the `main` branch. The application runs on
port 3100 of the server, because other applications already use 80, 3000 and 8080.
