terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.00"
    }
  }

  required_version = ">= 1.4.2"
  backend "s3" {
    key    = "blueberry-treasury-psp-balance-scraper/blueberry-treasury-psp-balance-scraper-terraform.tfstate"
    region = "ap-southeast-2"
  }
}

provider "aws" {
  region = "ap-southeast-2"
  default_tags {
    tags = {
      ManagedBy    = "Terraform"
      BusinessUnit = "Blueberry."
      Department   = "Finance"
      Project      = "Treasury"
    }
  }
}