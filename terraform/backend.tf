terraform {
  backend "s3" {
    bucket       = "8byte-tf-state-roshan0102"
    key          = "8byte-assignment/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}
