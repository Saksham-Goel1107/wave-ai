import { Client, Storage } from "appwrite";

const client = new Client();

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "wave-ai-agent";

client
  .setEndpoint(endpoint)
  .setProject(projectId);

export const appwriteClient = client;
export const appwriteStorage = new Storage(client);
export const APPWRITE_BUCKET_ID = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID || "attachments";
