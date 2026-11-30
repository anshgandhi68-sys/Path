#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { RaahiStack } from "../lib/raahi-stack";

const app = new cdk.App();

new RaahiStack(app, "RaahiPilotStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || "ap-south-1",
  },
  description:
    "RAAHI — The Journey Continuity Engine (IIT Bombay Campus-to-Cloud Pilot Stack in ap-south-1)",
});
