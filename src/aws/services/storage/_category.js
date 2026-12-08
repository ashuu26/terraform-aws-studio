/* Shared helpers for the AWS storage services. Loaded before the service files
   of this category (see manifest.json). */

'use strict';

const s3Ref = x => x.has('s3') ? 'aws_s3_bucket.main.id' : x.v('s3_bucket_id', 'string', 'Name of an existing S3 bucket');
