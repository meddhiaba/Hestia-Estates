import { describe, expect, it } from "vitest";

import { getPropertyCoverImage, getPropertyImages, resolveMediaUrl } from "@/lib/media";
import type { Property, PropertyMedia } from "@/lib/models";

describe("media helpers", () => {
  it("returns placeholder when no media", () => {
    const p = { id: "1", title: "t", offer_type: "ACTIVE", transaction_type: "SALE", type: "APARTMENT", price: "1", status: "AVAILABLE" } as unknown as Property;
    expect([
      "/images/hestia/hero-hestia-home.jpg",
      "/images/hestia/lifestyle-hestia-home.jpg",
      "/images/property-placeholder.svg",
    ]).toContain(getPropertyCoverImage(p));
  });

  it("extracts urls from media array", () => {
    const p = {
      id: "1",
      title: "t",
      offer_type: "ACTIVE",
      transaction_type: "SALE",
      type: "APARTMENT",
      price: "1",
      status: "AVAILABLE",
      media_items: [
        {
          id: "m1",
          url: "a.jpg",
          kind: "IMAGE_2D",
          sort_order: 1,
        },
        {
          id: "m2",
          url: "b.jpg",
          kind: "IMAGE_2D",
          sort_order: 2,
        },
      ],
    } as unknown as Property;

    expect(getPropertyImages(p)).toEqual([
      "/uploads/properties/a.jpg",
      "/uploads/properties/b.jpg",
    ]);
  });

  it("ignores video and 3D assets for image-only helper outputs", () => {
    const p = {
      id: "2",
      title: "t",
      offer_type: "ACTIVE",
      transaction_type: "SALE",
      type: "APARTMENT",
      price: "1",
      status: "AVAILABLE",
      media_items: [
        {
          id: "m1",
          url: "tour.mp4",
          kind: "VIDEO",
          sort_order: 0,
          is_cover: true,
        },
        {
          id: "m2",
          url: "model.glb",
          kind: "IMAGE_3D",
          sort_order: 1,
        },
        {
          id: "m3",
          url: "photo.jpg",
          kind: "IMAGE_2D",
          sort_order: 2,
        },
      ],
    } as unknown as Property;

    expect(getPropertyImages(p)).toEqual([
      "/uploads/properties/photo.jpg",
    ]);
    expect(getPropertyCoverImage(p)).toBe(
      "/uploads/properties/photo.jpg",
    );
  });

  it("normalizes absolute backend media URLs to frontend-relative upload paths", () => {
    expect(
      resolveMediaUrl({
        id: "m-1",
        url: "http://localhost:3001/uploads/properties/demo/model.glb",
        kind: "IMAGE_3D",
        sort_order: 0,
      } as PropertyMedia),
    ).toBe("/uploads/properties/demo/model.glb");
  });
});
