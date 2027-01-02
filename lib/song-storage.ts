import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export function songStorage(projectOrg?: string) {
  const client = new S3Client({
    region: required("S3_REGION"),
    endpoint: required("S3_ENDPOINT"),
    credentials: {
      accessKeyId: required("S3_ACCESS_KEY_ID"),
      secretAccessKey: required("S3_SECRET_ACCESS_KEY"),
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  const bucket = required("S3_BUCKET");
  const object = (id: string) => ({
    Bucket: bucket,
    Key: projectOrg ? `projects/${projectOrg}/${id}` : `songs/${id}.mp3`,
  });
  return {
    remove(id: string) {
      return client.send(new DeleteObjectCommand(object(id)));
    },
    put(id: string, audio: Uint8Array) {
      return client.send(
        new PutObjectCommand({
          ...object(id),
          Body: audio,
          ContentType: projectOrg ? "application/octet-stream" : "audio/mpeg",
        }),
      );
    },
    get(id: string, range: string | null) {
      return client.send(
        new GetObjectCommand({
          ...object(id),
          Range: range ?? undefined,
        }),
      );
    },
  };
}
