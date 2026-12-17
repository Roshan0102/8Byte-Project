terraform {
  backend "s3" {
    bucket       = "8byte-tf-state-bucket-roshan"
    key          = "8byte-assignment/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
