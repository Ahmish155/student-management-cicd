// CI/CD pipeline for the Student Management System.
// It is started by the GitHub webhook on every push.
pipeline {
    agent any

    triggers { githubPush() }

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15'))
    }

    environment {
        APP_IMAGE  = 'student-management-app'
        TEST_IMAGE = 'student-selenium-tests'
        NETWORK    = 'student-net'
        APP_NAME   = 'student-app'
        DB_NAME    = 'student-db'
        APP_PORT   = '3100'   // 3000 is used by another application
    }

    stages {
        stage('Code Linting') {
            steps {
                deleteDir()
                checkout scm
                script {
                    docker.image('node:22-alpine').inside('-e HOME=/tmp') {
                        dir('app') {
                            sh 'npm ci --no-fund --no-audit'
                            sh 'mkdir -p reports && npm run lint:report'
                        }
                    }
                }
            }
            post {
                always {
                    // Shows the linting results on the build page
                    recordIssues enabledForFailure: true,
                        tools: [esLint(pattern: 'app/reports/eslint.xml')]
                    archiveArtifacts artifacts: 'app/reports/eslint.xml', allowEmptyArchive: true
                }
            }
        }

        stage('Code Build') {
            steps {
                script {
                    docker.image('node:22-alpine').inside('-e HOME=/tmp') {
                        dir('app') {
                            sh 'npm run build'
                            sh 'test -s dist/index.html && test -s dist/app.js && test -s dist/style.css'
                        }
                    }
                }
                archiveArtifacts artifacts: 'app/dist/**'
            }
        }

        stage('Containerized Deployment') {
            environment {
                // Username and password stored in Jenkins, not in this file
                DB = credentials('student-db')
            }
            steps {
                script {
                    docker.build("${APP_IMAGE}:${BUILD_NUMBER}", 'app')
                }
                sh '''
                    docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK"

                    # The database container and its volume are kept between builds
                    if [ -z "$(docker ps -q -f "name=^${DB_NAME}$")" ]; then
                        docker rm -f "$DB_NAME" >/dev/null 2>&1 || true
                        export MYSQL_USER="$DB_USR" MYSQL_PASSWORD="$DB_PSW"
                        docker run -d --name "$DB_NAME" --network "$NETWORK" --restart unless-stopped \
                            -v student-db-data:/var/lib/mysql \
                            -e MYSQL_DATABASE=student_db -e MYSQL_USER -e MYSQL_PASSWORD \
                            -e MYSQL_RANDOM_ROOT_PASSWORD=yes \
                            mysql:8.4
                    fi

                    docker rm -f "$APP_NAME" >/dev/null 2>&1 || true
                    export DB_USER="$DB_USR" DB_PASSWORD="$DB_PSW"
                    docker run -d --name "$APP_NAME" --network "$NETWORK" --restart unless-stopped \
                        -p "$APP_PORT:3000" \
                        -e DB_HOST="$DB_NAME" -e DB_NAME=student_db -e DB_USER -e DB_PASSWORD \
                        "$APP_IMAGE:$BUILD_NUMBER"
                '''
                // /ready runs a query, so this checks the port and the database connection
                sh '''
                    for i in $(seq 1 40); do
                        if curl -fsS "http://localhost:$APP_PORT/ready"; then
                            echo; echo "Application is ready on port $APP_PORT"
                            docker ps --filter "network=$NETWORK"
                            exit 0
                        fi
                        sleep 3
                    done
                    echo "Application did not become ready"
                    docker logs --tail 30 "$APP_NAME"
                    exit 1
                '''
            }
        }

        stage('Containerized Selenium Testing') {
            steps {
                script {
                    docker.build("${TEST_IMAGE}:${BUILD_NUMBER}", 'selenium-tests')
                }
                sh '''
                    mkdir -p reports
                    docker run --rm --network "$NETWORK" --shm-size=1g \
                        --user "$(id -u):$(id -g)" -e HOME=/tmp \
                        -e BASE_URL="http://$APP_NAME:3000" \
                        -v "$WORKSPACE/reports:/reports" \
                        "$TEST_IMAGE:$BUILD_NUMBER"
                '''
            }
        }
    }

    post {
        always {
            script {
                // If an earlier stage failed, the tests did not run. The report then says so.
                if (!fileExists('reports/report.xml')) {
                    writeFile file: 'reports/report.xml', text: '''<?xml version="1.0" encoding="utf-8"?>
<testsuites><testsuite name="selenium" tests="1" skipped="1" failures="0" errors="0">
<testcase classname="selenium" name="tests_not_run"><skipped message="An earlier pipeline stage failed, so the Selenium tests did not run."/></testcase>
</testsuite></testsuites>
'''
                }
            }
            junit 'reports/report.xml'
            archiveArtifacts artifacts: 'reports/report.xml'
            emailext(
                to: '$DEFAULT_RECIPIENTS',
                subject: "${currentBuild.currentResult}: ${env.JOB_NAME} build #${env.BUILD_NUMBER}",
                mimeType: 'text/html',
                body: """<p>The CI/CD pipeline has finished.</p>
<table cellpadding="6">
<tr><td>Job</td><td>${env.JOB_NAME}</td></tr>
<tr><td>Build number</td><td>${env.BUILD_NUMBER}</td></tr>
<tr><td>Status</td><td><b>${currentBuild.currentResult}</b></td></tr>
<tr><td>Build URL</td><td><a href="${env.BUILD_URL}">${env.BUILD_URL}</a></td></tr>
</table>
<p>The Selenium test report (report.xml) is attached.</p>""",
                attachmentsPattern: 'reports/report.xml'
            )
        }
    }
}
