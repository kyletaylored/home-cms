import type { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import { bearerAuth, bearerOrScreen, commonErrors, conflict, errorResponse, jsonBody, jsonResponse, notFound } from "../common";
import { Schemas } from "../components";

const params = z.object({ id: z.string() });
const notYours = errorResponse("Someone else added it, and the login is below family_manager", "FORBIDDEN");

export function registerPhotoPaths(registry: OpenAPIRegistry) {
  registry.registerPath({
    method: "get",
    path: "/idle-screen",
    tags: ["Photos"],
    summary: "What a kitchen screen shows when nobody touches it",
    description: "The photos that aren't hidden, the last one added first, and the next calendar event in the next seven days, today included.",
    security: bearerOrScreen,
    responses: { 200: jsonResponse(Schemas.IdleScreen, "Photos and the next event"), 401: commonErrors[401] },
  });

  registry.registerPath({
    method: "get",
    path: "/photos",
    tags: ["Photos"],
    summary: "List every photo, hidden ones too",
    description: "The last one added first. A household keeps at most 500. Not for a child's login.",
    security: bearerAuth,
    responses: {
      200: jsonResponse(z.array(Schemas.Photo), "Photos"),
      401: commonErrors[401],
      403: commonErrors[403],
    },
  });

  registry.registerPath({
    method: "post",
    path: "/photos",
    tags: ["Photos"],
    summary: "Add a photo",
    description:
      "A JPEG, PNG or WebP file of at most 5MB, checked by its content. It is kept as it was sent, so make it small and " +
      "take out its location first: the web app sends JPEG files of at most 1920 pixels, without any details. Not for a child's login.",
    security: bearerAuth,
    request: {
      body: {
        description: "The photo",
        required: true,
        content: {
          "multipart/form-data": {
            schema: z.object({
              image: z.string().openapi({ type: "string", format: "binary" }),
              takenAt: z.iso.datetime({ offset: true }).optional(),
            }),
          },
        },
      },
    },
    responses: {
      201: jsonResponse(Schemas.Photo, "Added"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: commonErrors[403],
      409: { ...conflict, description: "There are 500 photos already" },
    },
  });

  registry.registerPath({
    method: "patch",
    path: "/photos/{id}",
    tags: ["Photos"],
    summary: "Hide a photo from the kitchen screen, or show it again",
    description: "For whoever added it, and for a family_manager or admin.",
    security: bearerAuth,
    request: { params, body: jsonBody(Schemas.UpdatePhoto) },
    responses: {
      200: jsonResponse(Schemas.Photo, "Saved"),
      400: commonErrors[400],
      401: commonErrors[401],
      403: notYours,
      404: notFound,
    },
  });

  registry.registerPath({
    method: "delete",
    path: "/photos/{id}",
    tags: ["Photos"],
    summary: "Delete a photo and its file",
    description: "For whoever added it, and for a family_manager or admin.",
    security: bearerAuth,
    request: { params },
    responses: {
      200: jsonResponse(z.object({}), "Deleted"),
      401: commonErrors[401],
      403: notYours,
      404: notFound,
      409: { ...conflict, description: "The file is in use. Nothing was deleted" },
    },
  });

  registry.registerPath({
    method: "get",
    path: "/photos/{id}/image",
    tags: ["Photos"],
    summary: "The picture itself",
    description: "Unlike `/uploads`, this needs a login or a paired screen. A hidden photo answers 404 to a screen and to a child's login.",
    security: bearerOrScreen,
    request: { params },
    responses: {
      200: {
        description: "The image bytes. Only the browser that asked may cache them.",
        content: { "image/*": { schema: { type: "string", format: "binary" } } },
      },
      401: commonErrors[401],
      404: notFound,
    },
  });
}
