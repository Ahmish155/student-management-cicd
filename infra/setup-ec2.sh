#!/bin/bash
# Prepares an Ubuntu 24.04 EC2 instance: Docker, Java, Jenkins and its plugins.
# Used as EC2 user data, so it runs once as root. Log: /var/log/setup-ec2.log
set -euxo pipefail
exec > >(tee /var/log/setup-ec2.log) 2>&1
export DEBIAN_FRONTEND=noninteractive

# Swap space helps small instances when Jenkins and Chromium run together
if [ ! -f /swapfile ]; then
  fallocate -l 3G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update
apt-get install -y fontconfig openjdk-21-jre git curl wget docker.io docker-buildx

# Jenkins LTS from the official repository
mkdir -p /etc/apt/keyrings
wget -O /etc/apt/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key
echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" \
  > /etc/apt/sources.list.d/jenkins.list
apt-get update
apt-get install -y jenkins
systemctl stop jenkins

# Jenkins needs permission to use Docker
usermod -aG docker jenkins

# Plugins used by the Jenkinsfile
cat > /tmp/plugins.txt <<'PLUGINS'
git
github
workflow-aggregator
pipeline-stage-view
docker-workflow
credentials-binding
junit
warnings-ng
email-ext
timestamper
PLUGINS
cd /tmp
base=https://github.com/jenkinsci/plugin-installation-manager-tool/releases/download/2.17.0
wget -q "$base/jenkins-plugin-manager-2.17.0.jar"
java -jar jenkins-plugin-manager-2.17.0.jar --war /usr/share/java/jenkins.war \
  --plugin-download-directory /var/lib/jenkins/plugins --plugin-file /tmp/plugins.txt
chown -R jenkins:jenkins /var/lib/jenkins/plugins

systemctl enable --now docker
systemctl enable --now jenkins
echo "SETUP COMPLETE"
