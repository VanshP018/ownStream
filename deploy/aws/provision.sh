#!/usr/bin/env bash
# Creates (or reuses) the AWS infrastructure for OwnStream: one EC2 instance with Docker,
# a security group, an SSH key pair and a static Elastic IP. Safe to re-run.
#   AWS_REGION=ap-south-1 INSTANCE_TYPE=t4g.small ./deploy/aws/provision.sh
set -euo pipefail

REGION="${AWS_REGION:-ap-south-1}"         # Mumbai: lowest latency for Indian viewers
TYPE="${INSTANCE_TYPE:-t4g.small}"          # 2 vCPU / 2 GB, ARM (Graviton)
NAME="ownstream"
KEY_FILE="${KEY_FILE:-$HOME/.ssh/ownstream-aws}"
DISK_GB="${DISK_GB:-30}"
export AWS_DEFAULT_REGION="$REGION"
tagspec() { echo "ResourceType=$1,Tags=[{Key=Name,Value=$NAME},{Key=app,Value=ownstream}]"; }

echo "▶ Region $REGION, instance $TYPE"
aws sts get-caller-identity --query Account --output text >/dev/null

# 1. SSH key (stays on this machine; only the public half goes to AWS)
if [ ! -f "$KEY_FILE" ]; then
  ssh-keygen -t ed25519 -N "" -C "ownstream-deploy" -f "$KEY_FILE" >/dev/null
  echo "  created SSH key $KEY_FILE"
fi
if ! aws ec2 describe-key-pairs --key-names "$NAME" >/dev/null 2>&1; then
  aws ec2 import-key-pair --key-name "$NAME" --public-key-material "fileb://$KEY_FILE.pub" \
    --tag-specifications "$(tagspec key-pair)" >/dev/null
  echo "  imported key pair '$NAME'"
fi

# 2. Security group: HTTP/HTTPS from anywhere, SSH only from this machine's current IP
VPC_ID=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
SG_ID=$(aws ec2 describe-security-groups --filters Name=group-name,Values=$NAME Name=vpc-id,Values="$VPC_ID" \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || true)
if [ -z "$SG_ID" ] || [ "$SG_ID" = "None" ]; then
  SG_ID=$(aws ec2 create-security-group --group-name $NAME --description "OwnStream web" --vpc-id "$VPC_ID" \
    --tag-specifications "$(tagspec security-group)" --query GroupId --output text)
  for p in 80 443; do
    aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --ip-permissions \
      "IpProtocol=tcp,FromPort=$p,ToPort=$p,IpRanges=[{CidrIp=0.0.0.0/0}],Ipv6Ranges=[{CidrIpv6=::/0}]" >/dev/null
  done
  aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --ip-permissions \
    "IpProtocol=udp,FromPort=443,ToPort=443,IpRanges=[{CidrIp=0.0.0.0/0}]" >/dev/null   # HTTP/3
  echo "  created security group $SG_ID"
fi
MY_IP=$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')
aws ec2 authorize-security-group-ingress --group-id "$SG_ID" --ip-permissions \
  "IpProtocol=tcp,FromPort=22,ToPort=22,IpRanges=[{CidrIp=$MY_IP/32,Description=deploy}]" >/dev/null 2>&1 \
  && echo "  allowed SSH from $MY_IP" || echo "  SSH from $MY_IP already allowed"

# 3. Instance (Ubuntu 24.04 LTS ARM, Docker installed on first boot, IMDSv2 only, encrypted disk)
INSTANCE_ID=$(aws ec2 describe-instances --filters Name=tag:Name,Values=$NAME \
  Name=instance-state-name,Values=pending,running,stopping,stopped --query 'Reservations[0].Instances[0].InstanceId' --output text)
if [ "$INSTANCE_ID" = "None" ] || [ -z "$INSTANCE_ID" ]; then
  AMI=$(aws ssm get-parameter --name /aws/service/canonical/ubuntu/server/24.04/stable/current/arm64/hvm/ebs-gp3/ami-id \
    --query Parameter.Value --output text)
  USER_DATA=$(cat <<'CLOUDINIT'
#!/bin/bash
set -eux
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y docker.io docker-compose-v2 unattended-upgrades
systemctl enable --now docker
usermod -aG docker ubuntu
mkdir -p /opt/ownstream && chown ubuntu:ubuntu /opt/ownstream
touch /var/lib/cloud/ownstream-ready
CLOUDINIT
)
  INSTANCE_ID=$(aws ec2 run-instances --image-id "$AMI" --instance-type "$TYPE" --key-name $NAME \
    --security-group-ids "$SG_ID" --user-data "$USER_DATA" \
    --metadata-options HttpTokens=required,HttpEndpoint=enabled \
    --block-device-mappings "DeviceName=/dev/sda1,Ebs={VolumeSize=$DISK_GB,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}" \
    --tag-specifications "$(tagspec instance)" "$(tagspec volume)" \
    --query 'Instances[0].InstanceId' --output text)
  echo "  launched instance $INSTANCE_ID"
fi
aws ec2 wait instance-running --instance-ids "$INSTANCE_ID"

# 4. Static IP (so the DNS record never has to change)
ALLOC_ID=$(aws ec2 describe-addresses --filters Name=tag:Name,Values=$NAME --query 'Addresses[0].AllocationId' --output text)
if [ "$ALLOC_ID" = "None" ] || [ -z "$ALLOC_ID" ]; then
  ALLOC_ID=$(aws ec2 allocate-address --domain vpc --tag-specifications "$(tagspec elastic-ip)" --query AllocationId --output text)
fi
aws ec2 associate-address --instance-id "$INSTANCE_ID" --allocation-id "$ALLOC_ID" >/dev/null
IP=$(aws ec2 describe-addresses --allocation-ids "$ALLOC_ID" --query 'Addresses[0].PublicIp' --output text)

echo
echo "✅ Instance $INSTANCE_ID is running at $IP"
echo "   SSH: ssh -i $KEY_FILE ubuntu@$IP"
echo "$IP" > "$(dirname "$0")/.host"
