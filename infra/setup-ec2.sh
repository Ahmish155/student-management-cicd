#!/bin/bash
# Prepares the Amazon Linux 2023 EC2 instance: swap, Java, Jenkins and plugins.
# Docker is already installed on this instance. Run with: sudo bash setup-ec2.sh
set -euo pipefail
JENKINS_PORT=9012   # 80, 3000 and 8080 are used by other applications

# Swap space helps when Jenkins, MySQL and Chromium run together
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Jenkins LTS from the official repository
curl -fsSL -o /etc/yum.repos.d/jenkins.repo https://pkg.jenkins.io/rpm-stable/jenkins.repo
dnf install -y java-21-amazon-corretto-headless fontconfig dejavu-sans-fonts git
dnf install -y jenkins

mkdir -p /etc/systemd/system/jenkins.service.d
cat > /etc/systemd/system/jenkins.service.d/override.conf <<CONF
[Service]
Environment="JENKINS_PORT=$JENKINS_PORT"
Environment="JAVA_OPTS=-Djava.awt.headless=true -Xmx1g"
CONF

# Jenkins needs permission to use Docker
usermod -aG docker jenkins

# Plugins used by the Jenkinsfile
tools=$(mktemp -d)
base=https://github.com/jenkinsci/plugin-installation-manager-tool/releases/download/2.17.0
curl -fsSL -o "$tools/pim.jar" "$base/jenkins-plugin-manager-2.17.0.jar"
java -jar "$tools/pim.jar" --war /usr/share/java/jenkins.war \
  --plugin-download-directory /var/lib/jenkins/plugins \
  --plugins git github workflow-aggregator pipeline-stage-view docker-workflow \
    credentials-binding junit warnings-ng email-ext timestamper
chown -R jenkins:jenkins /var/lib/jenkins

systemctl daemon-reload
systemctl enable --now jenkins
echo "SETUP COMPLETE"
