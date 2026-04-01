import { readFileSync } from "node:fs";

/**
 * LinkedIn posting service.
 *
 * Uses LinkedIn's API v2 with OAuth 2.0.
 * Required settings (stored in DB settings table):
 *   - linkedin_access_token: OAuth access token
 *   - linkedin_person_urn: e.g. "urn:li:person:xxxxxxx"
 *
 * To get these:
 * 1. Create a LinkedIn app at https://www.linkedin.com/developers/
 * 2. Request "w_member_social" and "r_liteprofile" permissions
 * 3. Complete OAuth flow to get access token
 * 4. Get your person URN from /v2/userinfo endpoint
 */

export interface LinkedInPostRequest {
  text: string;
  imagePath?: string;
  authorUrn: string;
  accessToken: string;
}

export interface LinkedInPostResult {
  success: boolean;
  postId?: string;
  postUrl?: string;
  error?: string;
}

// Step 1: Register an image upload
async function registerImageUpload(authorUrn: string, accessToken: string): Promise<{ uploadUrl: string; asset: string }> {
  const res = await fetch("https://api.linkedin.com/v2/assets?action=registerUpload", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        owner: authorUrn,
        serviceRelationships: [
          {
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent",
          },
        ],
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LinkedIn register upload failed: ${err}`);
  }

  const data = await res.json();
  const uploadMechanism = data.value.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"];

  return {
    uploadUrl: uploadMechanism.uploadUrl,
    asset: data.value.asset,
  };
}

// Step 2: Upload the image binary
async function uploadImage(uploadUrl: string, imagePath: string, accessToken: string): Promise<void> {
  const imageBuffer = readFileSync(imagePath);

  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "image/png",
    },
    body: imageBuffer,
  });

  if (!res.ok && res.status !== 201) {
    throw new Error(`LinkedIn image upload failed: ${res.status}`);
  }
}

// Step 3: Create the post
export async function postToLinkedIn(request: LinkedInPostRequest): Promise<LinkedInPostResult> {
  try {
    let mediaContent: any = undefined;

    // If there's an image, upload it first
    if (request.imagePath) {
      const { uploadUrl, asset } = await registerImageUpload(request.authorUrn, request.accessToken);
      await uploadImage(uploadUrl, request.imagePath, request.accessToken);

      mediaContent = {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: request.text },
          shareMediaCategory: "IMAGE",
          media: [
            {
              status: "READY",
              media: asset,
            },
          ],
        },
      };
    }

    const postBody: any = {
      author: request.authorUrn,
      lifecycleState: "PUBLISHED",
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    };

    if (mediaContent) {
      postBody.specificContent = mediaContent;
    } else {
      postBody.specificContent = {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: request.text },
          shareMediaCategory: "NONE",
        },
      };
    }

    const res = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${request.accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(postBody),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return { success: false, error: `LinkedIn API error (${res.status}): ${errBody}` };
    }

    const postId = res.headers.get("x-restli-id") || "";
    return {
      success: true,
      postId,
      postUrl: `https://www.linkedin.com/feed/update/${postId}`,
    };

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
