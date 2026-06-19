const bcrypt = require("bcryptjs");

const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");
const {
  buildProfilePhotoUrl,
  deleteManagedProfilePhotoByUrl,
} = require("../utils/profilePhoto");

const AGENT_PROFILE_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  email: true,
  phone: true,
  timezone: true,
  status: true,
  google_calendar_id: true,
  profile_photo_url: true,
  last_login: true,
};

// Parses boolean.
function parseBoolean(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "n", "off"].includes(normalized)) return false;
  return null;
}

class StaffProfileService {
  async getAgentProfile(agentId) {
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: AGENT_PROFILE_SELECT,
    });
    if (!agent || agent.status !== "ACTIVE") {
      throw ApiError.unauthorized("Agent not found or suspended");
    }
    return agent;
  }

  async updateAgentProfile(agentId, payload, profilePhotoFile) {
    const existing = await this.getAgentProfile(agentId);
    const data = {};

    if (payload.first_name !== undefined) {
      const firstName = String(payload.first_name || "").trim();
      if (!firstName) throw ApiError.badRequest("first_name cannot be empty");
      data.first_name = firstName;
    }

    if (payload.last_name !== undefined) {
      const lastName = String(payload.last_name || "").trim();
      if (!lastName) throw ApiError.badRequest("last_name cannot be empty");
      data.last_name = lastName;
    }

    if (payload.phone !== undefined) {
      const phone = String(payload.phone || "").trim();
      data.phone = phone || null;
    }

    if (payload.timezone !== undefined) {
      const timezone = String(payload.timezone || "").trim();
      data.timezone = timezone || null;
    }

    if (payload.email !== undefined) {
      const proposed = String(payload.email || "").trim().toLowerCase();
      const current = String(existing.email || "").trim().toLowerCase();
      if (proposed && proposed !== current) {
        throw ApiError.badRequest("Agent email cannot be changed.");
      }
    }

    const removePhoto = parseBoolean(payload.remove_photo) === true;
    if (profilePhotoFile) {
      data.profile_photo_url = buildProfilePhotoUrl(profilePhotoFile.filename);
    } else if (removePhoto) {
      data.profile_photo_url = null;
    }

    if (!Object.keys(data).length) {
      throw ApiError.badRequest("No profile changes provided");
    }

    const updated = await prisma.agent.update({
      where: { id: agentId },
      data,
      select: AGENT_PROFILE_SELECT,
    });

    const oldPhotoUrl = String(existing.profile_photo_url || "").trim();
    const nextPhotoUrl = String(updated.profile_photo_url || "").trim();
    if (oldPhotoUrl && oldPhotoUrl !== nextPhotoUrl) {
      await deleteManagedProfilePhotoByUrl(oldPhotoUrl);
    }

    return updated;
  }

  async changeAgentPassword(agentId, { current_password, new_password }) {
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: {
        id: true,
        status: true,
        password_hash: true,
      },
    });

    if (!agent || agent.status !== "ACTIVE") {
      throw ApiError.unauthorized("Agent not found or suspended");
    }

    if (!agent.password_hash) {
      throw ApiError.unauthorized("This agent has no password set yet");
    }

    const isMatch = await bcrypt.compare(String(current_password || ""), agent.password_hash);
    if (!isMatch) {
      throw ApiError.unauthorized("Current password is incorrect");
    }

    const passwordHash = await bcrypt.hash(String(new_password || ""), 12);
    await prisma.agent.update({
      where: { id: agentId },
      data: { password_hash: passwordHash },
    });

    return { updated: true };
  }
}

module.exports = new StaffProfileService();
