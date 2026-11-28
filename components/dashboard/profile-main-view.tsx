"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  User as UserIcon,
  Mail,
  Sliders,
  Check,
  X,
  Camera,
  RefreshCw,
  ExternalLink,
  Pencil,
  Terminal,
  Code2,
  Shield,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { uploadFiles } from "@/lib/uploadthing-client";

// Custom GitHub SVG
function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

interface ProfileMainViewProps {
  user: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
    githubUsername: string | null;
    bio?: string | null;
    hasGithubToken: boolean;
    createdAtFormatted: string;
  };
  stats: {
    reposCount: number;
    findingsCount: number;
    scansCount: number;
  };
}

export function ProfileMainView({ user: initialUser, stats }: ProfileMainViewProps) {
  const [currentUser, setCurrentUser] = useState(initialUser);

  // Edit Mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [originalSnapshot, setOriginalSnapshot] = useState({
    name: initialUser.name || "",
    bio: initialUser.bio || "",
  });
  const [formName, setFormName] = useState(initialUser.name || "");
  const [formBio, setFormBio] = useState(initialUser.bio || "");
  const [isSaving, setIsSaving] = useState(false);

  // Calculate strict dirty state
  const isDirty =
    formName.trim() !== originalSnapshot.name.trim() ||
    formBio.trim() !== originalSnapshot.bio.trim();

  // Avatar states
  const [isSyncingGithub, setIsSyncingGithub] = useState(false);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Circular Crop Canvas Controls
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewImgRef = useRef<HTMLImageElement>(null);
  const cropContainerRef = useRef<HTMLDivElement>(null);

  // Floating Toast
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  // Enter edit mode
  const handleStartEdit = () => {
    setOriginalSnapshot({
      name: currentUser.name || "",
      bio: currentUser.bio || "",
    });
    setFormName(currentUser.name || "");
    setFormBio(currentUser.bio || "");
    setIsEditMode(true);
  };

  // Cancel edit mode (revert changes)
  const handleCancelEdit = () => {
    setFormName(originalSnapshot.name);
    setFormBio(originalSnapshot.bio);
    setIsEditMode(false);
  };

  // Save changes to /api/user/profile
  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isDirty || isSaving) return;

    setIsSaving(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName.trim(),
          bio: formBio.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile");
      }

      // Update current user & snapshot with fresh response from DB
      setCurrentUser((prev) => ({
        ...prev,
        name: data.user.name,
        bio: data.user.bio,
      }));
      setOriginalSnapshot({
        name: data.user.name || "",
        bio: data.user.bio || "",
      });
      setIsEditMode(false);
      showToast("Profile identity updated successfully", "success");
    } catch (err: any) {
      showToast(err.message || "Failed to save profile changes", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Sync avatar directly from GitHub
  const handleSyncGithubAvatar = async () => {
    if (isSyncingGithub) return;
    setIsSyncingGithub(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncGithubAvatar: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to sync GitHub avatar");
      }
      setCurrentUser((prev) => ({
        ...prev,
        avatarUrl: data.user.avatarUrl,
      }));
      showToast("GitHub avatar synced directly to profile", "success");
    } catch (err: any) {
      showToast(err.message || "Unable to sync GitHub avatar", "error");
    } finally {
      setIsSyncingGithub(false);
    }
  };

  // File selection for Photo Cropper
  const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImageSrc(reader.result?.toString() || null);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setIsCropModalOpen(true);
      });
      reader.readAsDataURL(file);
      // reset file input
      e.target.value = "";
    }
  };

  // Drag / Pan handlers for image manipulation underneath fixed circular mask
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch support for dragging
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setIsDragging(true);
      setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setPan({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomStep = 0.1;
    if (e.deltaY < 0) {
      setZoom((z) => Math.min(3, +(z + zoomStep).toFixed(2)));
    } else {
      setZoom((z) => Math.max(1, +(z - zoomStep).toFixed(2)));
    }
  };

  // Photo Crop & Upload Execution
  const handlePerformCrop = async () => {
    if (!previewImgRef.current) return;
    setIsUploadingPhoto(true);

    try {
      const img = previewImgRef.current;
      const canvas = document.createElement("canvas");
      const CROP_SIZE = 512;
      canvas.width = CROP_SIZE;
      canvas.height = CROP_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize 2D canvas context");

      // Container view circle is 260px in diameter
      const FRAME_SIZE = 260;

      // Natural image dimensions vs rendered dimensions
      const naturalWidth = img.naturalWidth;
      const naturalHeight = img.naturalHeight;

      // The image is rendered with max-width/height inside the container
      const renderedWidth = img.width;
      const renderedHeight = img.height;

      const scaleRatio = naturalWidth / renderedWidth;

      // Center coordinates of the circular aperture
      const centerX = renderedWidth / 2 + pan.x;
      const centerY = renderedHeight / 2 + pan.y;

      // Source rectangle on natural image
      const sourceSide = (FRAME_SIZE / zoom) * scaleRatio;
      const sourceX = (centerX - FRAME_SIZE / 2) * scaleRatio - (pan.x * scaleRatio);
      const sourceY = (centerY - FRAME_SIZE / 2) * scaleRatio - (pan.y * scaleRatio);

      // Render high-res image
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        Math.max(0, sourceX),
        Math.max(0, sourceY),
        sourceSide,
        sourceSide,
        0,
        0,
        CROP_SIZE,
        CROP_SIZE
      );

      // Convert canvas to blob
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.95)
      );

      if (!blob) throw new Error("Canvas blob conversion failed");

      const file = new File([blob], `avatar-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      // Upload directly to UploadThing CDN
      const res = await uploadFiles("profileImage", {
        files: [file],
      });

      if (!res || !res[0]?.url) {
        throw new Error("Upload failed. No CDN URL returned.");
      }

      const uploadedUrl = res[0].url;

      // Persist avatar in user record
      const updateRes = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: uploadedUrl }),
      });

      const updatedData = await updateRes.json();
      if (!updateRes.ok) {
        throw new Error(updatedData.error || "Failed to persist avatar");
      }

      setCurrentUser((prev) => ({
        ...prev,
        avatarUrl: updatedData.user.avatarUrl,
      }));

      setIsCropModalOpen(false);
      setImageSrc(null);
      showToast("Avatar cropped and uploaded successfully", "success");
    } catch (err: any) {
      console.error("Photo crop error:", err);
      showToast(err.message || "Failed to crop or upload image", "error");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      {/* Scrollable Container with Cockpit Pattern */}
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none">
        <div className="w-full max-w-7xl mx-auto space-y-8">
          {/* Hidden file input for Avatar */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={onSelectFile}
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
          />

      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="w-2 h-2 rounded-full bg-crimson animate-pulse" />
          <span className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
            IDENTITY & AUTONOMOUS ACCESS
          </span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground font-mono">
          Developer Profile
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your personal avatar, GitHub OAuth bindings, and autonomous modernization receipts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Avatar & Summary (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Avatar Card */}
          <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-xl relative overflow-hidden flex flex-col items-center text-center">
            {/* Top Ambient Glow & Accent Line (from Image 2) */}
            <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-crimson/80 to-transparent shadow-[0_0_15px_rgba(255,42,95,0.85)]" />
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-48 h-16 bg-crimson/25 blur-xl pointer-events-none rounded-full" />
            <div className="relative group">
              <div className="relative w-36 h-36 rounded-2xl overflow-hidden border-2 border-crimson/50 shadow-[0_0_25px_rgba(255,42,95,0.25)] bg-secondary/40 flex items-center justify-center">
                {currentUser.avatarUrl ? (
                  <Image
                    src={currentUser.avatarUrl}
                    alt={currentUser.name || "User"}
                    fill
                    sizes="144px"
                    className="object-cover"
                    priority
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-secondary text-4xl font-extrabold text-crimson font-mono">
                    {currentUser.name ? currentUser.name[0].toUpperCase() : "U"}
                  </div>
                )}
              </div>

              {/* Quick Camera Hover Pill */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 bg-black/60 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-xs font-mono font-medium backdrop-blur-none cursor-pointer"
              >
                <Camera className="w-5 h-5 text-crimson" />
                <span>Change Photo</span>
              </button>
            </div>

            <h2 className="text-xl font-bold font-mono text-foreground mt-4">
              {currentUser.name || "Anonymous Developer"}
            </h2>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">
              {currentUser.email}
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-crimson/10 text-crimson border border-crimson/30">
              <Code2 className="w-3.5 h-3.5" />
              <span>Modernization Lead</span>
            </div>

            {/* Photo Action Buttons */}
            <div className="w-full mt-6 space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 px-4 rounded-xl border border-border/80 hover:border-crimson/60 bg-secondary/50 hover:bg-secondary text-xs font-mono font-medium text-foreground transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Camera className="w-3.5 h-3.5 text-crimson" />
                <span>Upload & Crop Photo</span>
              </button>

              <button
                type="button"
                onClick={handleSyncGithubAvatar}
                disabled={isSyncingGithub}
                className="w-full py-2.5 px-4 rounded-xl border border-border/80 hover:border-border bg-secondary/30 hover:bg-secondary/60 text-xs font-mono text-muted-foreground hover:text-foreground transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSyncingGithub ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <GitHubIcon className="w-3.5 h-3.5" />
                )}
                <span>Use GitHub Photo</span>
              </button>
            </div>
          </div>

          {/* Account Summary Card */}
          <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-lg">
            <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-muted-foreground mb-4 flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-crimson" />
              <span>Account Summary</span>
            </h3>

            <div className="space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between py-2 border-b border-border/40">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
                  Repositories:
                </span>
                <span className="font-bold text-foreground">{stats.reposCount}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border/40">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                  Staged Diffs:
                </span>
                <span className="font-bold text-emerald-400">{stats.findingsCount}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-border/40">
                <span className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  AST Sweeps:
                </span>
                <span className="font-bold text-sky-400">{stats.scansCount}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-muted-foreground">Joined:</span>
                <span className="text-foreground">{currentUser.createdAtFormatted}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Personal Info & Integrations (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Personal Information Card */}
          <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-base font-mono font-bold text-foreground flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-crimson" />
                  Personal Information
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update your display name and linked developer role.
                </p>
              </div>

              {/* Edit Mode Status Indicator */}
              {isEditMode ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse">
                  Editing Mode Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-mono text-muted-foreground bg-secondary/50 border border-border/60">
                  Read Only
                </span>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-muted-foreground flex items-center justify-between">
                    <span>Full Name</span>
                    {isEditMode && (
                      <span className="text-[10px] text-crimson font-mono">Editable</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    disabled={!isEditMode || isSaving}
                    placeholder="Enter your full name"
                    className="w-full px-4 py-2.5 rounded-xl border border-border/80 bg-background/80 text-foreground font-mono text-xs focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson disabled:opacity-60 disabled:bg-secondary/30 disabled:cursor-not-allowed transition-colors"
                  />
                </div>

                {/* Email Address (Strictly Disabled, Verified badge removed) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-muted-foreground flex items-center justify-between">
                    <span>Email Address</span>
                    <span className="text-[10px] text-muted-foreground font-mono">Locked</span>
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={currentUser.email}
                      disabled
                      className="w-full px-4 py-2.5 rounded-xl border border-border/40 bg-secondary/20 text-muted-foreground font-mono text-xs cursor-not-allowed"
                    />
                    <Mail className="w-3.5 h-3.5 text-muted-foreground absolute right-3.5 top-3" />
                  </div>
                </div>

                {/* GitHub Username (Strictly Disabled, OAuth Bound) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-muted-foreground flex items-center justify-between">
                    <span>GitHub Username</span>
                    <span className="text-[10px] text-muted-foreground font-mono">OAuth Bound</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={currentUser.githubUsername || "Not linked"}
                      disabled
                      className="w-full px-4 py-2.5 rounded-xl border border-border/40 bg-secondary/20 text-muted-foreground font-mono text-xs cursor-not-allowed"
                    />
                    <GitHubIcon className="w-3.5 h-3.5 text-muted-foreground absolute right-3.5 top-3" />
                  </div>
                </div>

                {/* Primary Developer Role / Bio */}
                <div className="space-y-1.5">
                  <label className="text-xs font-mono font-medium text-muted-foreground flex items-center justify-between">
                    <span>Primary Developer Role</span>
                    {isEditMode && (
                      <span className="text-[10px] text-crimson font-mono">Editable</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={formBio}
                    onChange={(e) => setFormBio(e.target.value)}
                    disabled={!isEditMode || isSaving}
                    placeholder="e.g. Fullstack Systems Architect"
                    className="w-full px-4 py-2.5 rounded-xl border border-border/80 bg-background/80 text-foreground font-mono text-xs focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson disabled:opacity-60 disabled:bg-secondary/30 disabled:cursor-not-allowed transition-colors"
                  />
                </div>
              </div>

              {/* Action Buttons: Toggle Edit vs Cancel + Save */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-border/40">
                {!isEditMode ? (
                  <button
                    type="button"
                    onClick={handleStartEdit}
                    className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-mono font-semibold flex items-center gap-2 border border-border/80 transition-all cursor-pointer shadow-sm hover:border-crimson/50"
                  >
                    <Pencil className="w-3.5 h-3.5 text-crimson" />
                    <span>Edit Profile</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={isSaving}
                      className="px-4 py-2.5 rounded-xl bg-secondary/50 hover:bg-secondary text-muted-foreground hover:text-foreground text-xs font-mono font-medium border border-border/60 transition-all cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={!isDirty || isSaving}
                      className="px-5 py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-mono font-semibold flex items-center gap-2 shadow-[0_0_20px_rgba(255,42,95,0.35)] transition-all cursor-pointer"
                    >
                      {isSaving ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving Changes...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Save Changes</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>

          {/* GitHub Integration Card */}
          <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-secondary border border-border/60 text-foreground">
                  <GitHubIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-mono font-bold text-foreground">
                    GitHub Integration
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {currentUser.hasGithubToken
                      ? "Connected through the Graft GitHub App"
                      : "Connect GitHub to scan and open pull requests"}
                  </p>
                </div>
              </div>

              {currentUser.hasGithubToken ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Connected</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span>Token Missing</span>
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              GitHub authorization powers autonomous branch creation, Pull Request synthesis, and package manifest auditing directly on your repositories.
            </p>

            <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-end">
              <Link
                href="/dashboard/connect"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-crimson hover:underline"
              >
                <span>Manage Repositories & Tokens</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>

  {/* Circular Photo Crop Modal */}
  {isCropModalOpen && imageSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-card border border-border/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 border-b border-border/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-crimson" />
                <h3 className="text-sm font-mono font-bold text-foreground">
                  Crop Profile Photo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCropModalOpen(false);
                  setImageSrc(null);
                }}
                className="text-muted-foreground hover:text-foreground p-1 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Instruction Banner */}
            <div className="bg-secondary/40 px-4 py-2 border-b border-border/40 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
              <span>Drag to move image. Scroll or use slider to zoom.</span>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="text-crimson hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {/* Viewport with Fixed Circular Mask */}
            <div
              ref={cropContainerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onWheel={handleWheel}
              className="relative w-full h-80 bg-neutral-950 flex items-center justify-center overflow-hidden cursor-grab active:cursor-grabbing select-none"
            >
              {/* Underlying Image that user drags & scales */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={previewImgRef}
                src={imageSrc}
                alt="Source preview"
                draggable={false}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isDragging ? "none" : "transform 0.05s ease-out",
                  maxHeight: "260px",
                  maxWidth: "260px",
                  objectFit: "contain",
                }}
                className="pointer-events-none user-select-none"
              />

              {/* Fixed 260px Circular Aperture */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                {/* Dark Vignette around circle */}
                <div
                  className="w-[260px] h-[260px] rounded-full border-2 border-crimson/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] relative"
                  style={{ boxSizing: "content-box" }}
                >
                  {/* Subtle Grid crosshairs */}
                  <div className="absolute inset-0 border border-white/20 rounded-full" />
                </div>
              </div>
            </div>

            {/* Zoom Controls Bar */}
            <div className="p-4 bg-background border-t border-border/60 space-y-3">
              <div className="flex items-center gap-3">
                <ZoomOut className="w-4 h-4 text-muted-foreground" />
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-crimson cursor-pointer"
                />
                <ZoomIn className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-mono text-muted-foreground w-10 text-right">
                  {zoom.toFixed(1)}x
                </span>
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCropModalOpen(false);
                    setImageSrc(null);
                  }}
                  disabled={isUploadingPhoto}
                  className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground text-xs font-mono font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePerformCrop}
                  disabled={isUploadingPhoto}
                  className="px-5 py-2 rounded-xl bg-crimson hover:bg-crimson/90 text-white text-xs font-mono font-semibold flex items-center gap-2 shadow-[0_0_15px_rgba(255,42,95,0.3)] transition-all cursor-pointer disabled:opacity-50"
                >
                  {isUploadingPhoto ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading to CDN...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Crop & Upload</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Toast (Zero Layout Shifting) */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-3 duration-200">
          <div
            className={`px-4 py-3 rounded-xl shadow-2xl border text-xs font-mono flex items-center gap-2.5 backdrop-blur-md ${
              toastMessage.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200 shadow-emerald-950/50"
                : "bg-rose-950/90 border-rose-500/40 text-rose-200 shadow-rose-950/50"
            }`}
          >
            {toastMessage.type === "success" ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <X className="w-4 h-4 text-rose-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}
