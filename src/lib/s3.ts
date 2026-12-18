import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export interface MulterFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

export async function uploadFile(file: MulterFile): Promise<string> {
  const safeName = file.originalname.replace(/\s+/g, "_");
  const key = `profile-pics/${Date.now()}-${safeName}`;

  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME!,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype,
  });

  await s3Client.send(command);

  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}

export async function deleteFile(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME!,
    Key: key,
  });

  await s3Client.send(command);
}

export async function uploadPdfBuffer(
  pdfBuffer: Buffer,
  sessionId: string
): Promise<string> {
  const timestamp = Date.now();
  const fileName = `${sessionId}-${timestamp}.pdf`;
  const s3Key = `pdf-exports/${fileName}`;

  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME!,
    Key: s3Key,
    Body: pdfBuffer,
    ContentType: "application/pdf",
    ContentDisposition: `attachment; filename="dreamybot-${sessionId}.pdf"`,
  });

  await s3Client.send(command);

  return `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
}
