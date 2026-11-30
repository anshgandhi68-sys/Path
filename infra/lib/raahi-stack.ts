import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as budgets from "aws-cdk-lib/aws-budgets";
import { Construct } from "constructs";

export class RaahiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 1. Private S3 Bucket for street evidence photos & versioned pilot graph artifact
    const evidenceBucket = new s3.Bucket(this, "RaahiEvidenceBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      lifecycleRules: [
        {
          id: "ExpireDemoEvidenceAfter90Days",
          prefix: "evidence/",
          expiration: cdk.Duration.days(90),
        },
      ],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // 2. Economical On-Demand DynamoDB Table (Single-table design for Reports, Observations, Interventions, Audit)
    const recordsTable = new dynamodb.Table(this, "RaahiRecordsTable", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    recordsTable.addGlobalSecondaryIndex({
      indexName: "gsi1-status-created",
      partitionKey: { name: "gsi1pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "gsi1sk", type: dynamodb.AttributeType.STRING },
    });

    // 3. Amazon Cognito User Pool for City Intelligence Administrators & Moderators
    const userPool = new cognito.UserPool(this, "RaahiAdminUserPool", {
      selfSignUpEnabled: false,
      signInAliases: { email: true },
      passwordPolicy: {
        minLength: 12,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      mfa: cognito.Mfa.OPTIONAL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    new cognito.CfnUserPoolGroup(this, "AdminsGroup", {
      userPoolId: userPool.userPoolId,
      groupName: "admin",
      description: "City Intelligence Administrators",
    });

    new cognito.CfnUserPoolGroup(this, "ModeratorsGroup", {
      userPoolId: userPool.userPoolId,
      groupName: "moderator",
      description: "Accessibility Evidence Moderators",
    });

    const userPoolClient = userPool.addClient("RaahiWebClient", {
      authFlows: { userSrp: true },
      generateSecret: false,
    });

    // 4. Cost-Guardrail Budget ($5 USD/month)
    new budgets.CfnBudget(this, "RaahiMonthlyBudget", {
      budget: {
        budgetName: "raahi-pilot-monthly-5usd",
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: 5, unit: "USD" },
      },
    });

    new cdk.CfnOutput(this, "EvidenceBucketName", {
      value: evidenceBucket.bucketName,
    });
    new cdk.CfnOutput(this, "RecordsTableName", {
      value: recordsTable.tableName,
    });
    new cdk.CfnOutput(this, "CognitoUserPoolId", {
      value: userPool.userPoolId,
    });
    new cdk.CfnOutput(this, "CognitoClientId", {
      value: userPoolClient.userPoolClientId,
    });
  }
}
