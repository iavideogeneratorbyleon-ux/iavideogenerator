import { getAuthError } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../hooks/useTranslations';
import UpgrateModal from '../../components/upgrate-modal/UpgrateModal';
import { CempaiGlow, CempaiSurfaceAtmosphere } from '../../components/ui/CempaiAtmosphere/CempaiAtmosphere';
import VideoCard, {
  type PublishChannel,
  type VideoCardData,
} from '../../components/video-card/VideoCard';
import {
  getPlanWizardPolicy,
  normalizePlanTier,
} from '../../components/wizard/wizardPlanConfig';
import type { PlanTier } from '../../components/wizard/wizardStorage';
import styles from './Dashboard.module.css';

export type WorkspaceSection =
  | 'studio-lite'
  | 'dashboard'
  | 'text-to-speech';

interface DashboardProps {
  onOpenStudioLite: () => void;
  onCreditsChange?: (credits: number) => void;
}

export interface VideoItem extends VideoCardData {
  _id: string;
  jobId?: string;
  title: string;
  mode: string;
  aspectRatio: string;
  createdAt: string;
}

export interface CompletedGenerationResult {
  jobId?: string;
  videoUrl?: string;
  title: string;
  prompt: string;
  presetId: string;
  styleFormatId: string;
  aspectRatio: string;
  resolution: string;
  durationSec: number;
  voice: string;
  subtitlesEnabled?: boolean;
  subtitleStyle?: string;
  creditsRemaining?: number;
}

const API_BASE_URL =
  import.meta.env?.VITE_API_URL || 'http://localhost:3030';

export default function Dashboard({
  onOpenStudioLite,
  onCreditsChange,
}: DashboardProps) {
  const {
    user,
    isAuthenticated,
    planTier,
    credits,
    setCredits,
    setPlanTier,
    setSelectedPlanForAuth,
  } = useAuth();
  const {  language, t } = useTranslation();

  const normalizedPlan = normalizePlanTier(planTier);
  const planPolicy = getPlanWizardPolicy(normalizedPlan);
  const canRegenerateVideo = normalizedPlan !== 'free_trial';

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState<boolean>(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [watchingVideo, setWatchingVideo] = useState<VideoCardData | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const syncCredits = useCallback(
    (nextCredits: number) => {
      const safeCredits = Math.max(0, nextCredits);
      setCredits(safeCredits);
      onCreditsChange?.(safeCredits);
    },
    [onCreditsChange, setCredits]
  );

  useEffect(() => {
    const userCredits = (user as { credits?: number } | null)?.credits;
    if (typeof userCredits === 'number' && userCredits !== credits) {
      syncCredits(userCredits);
    } else if (
      !isAuthenticated &&
      normalizedPlan === 'free_trial' &&
      credits !== planPolicy.initialCredits
    ) {
      syncCredits(planPolicy.initialCredits);
    }
  }, [
    credits,
    isAuthenticated,
    normalizedPlan,
    planPolicy.initialCredits,
    syncCredits,
    user,
  ]);

  const loadUserVideos = useCallback(
    async (email: string) => {
      setLoadingVideos(true);
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/videos/${encodeURIComponent(email)}`,
          { credentials: 'include' }
        );
        const data = await res.json();
        if (!res.ok) {
          setVideos([]);
          setActionFeedback(getAuthError(language, data.code) ?? t.uiText.dashboard.couldNotLoadVideos);
          return;
        }
        if (data.success && Array.isArray(data.videos)) {
          setVideos(data.videos.map((video: VideoItem) => ({
            ...video,
            videoUrl: video.videoUrl?.startsWith('/videos/')
              ? `${API_BASE_URL}${video.videoUrl}`
              : video.videoUrl
          })));
        }

        const backendCredits =
          typeof data?.credits === 'number'
            ? data.credits
            : typeof data?.creditsRemaining === 'number'
            ? data.creditsRemaining
            : typeof data?.user?.credits === 'number'
            ? data.user.credits
            : undefined;

        if (typeof backendCredits === 'number') {
          syncCredits(backendCredits);
        }
      } catch (err) {
        console.error('Error loading user videos:', err);
        setActionFeedback(t.uiText.dashboard.couldNotLoadVideos);
      } finally {
        setLoadingVideos(false);
      }
    },
    [language, syncCredits, t]
  );

  useEffect(() => {
    if (!user?.email) {
      setVideos([]);
      setLoadingVideos(false);
      return;
    }

    loadUserVideos(user.email);
  }, [loadUserVideos, user?.email]);

  const handleSelectPlanInModal = (plan: PlanTier) => {
    const nextTier = normalizePlanTier(plan);
    const nextPolicy = getPlanWizardPolicy(nextTier);
    setPlanTier(nextTier);
    setSelectedPlanForAuth(nextTier);
    if (nextTier === 'free_trial' && credits < nextPolicy.initialCredits) {
      syncCredits(nextPolicy.initialCredits);
    }
    setIsUpgradeModalOpen(false);
  };

  const getVideoTitle = (vid: VideoCardData) =>
    vid.title?.trim() ||
    vid.llmDirective?.structuredScript?.title?.trim() ||
    (t.uiText.dashboard.untitledVideo);

  const getMediaUrl = (vid: VideoCardData) =>
    vid.videoUrl || vid.downloadUrl || vid.url || '';

  const handleWatchVideo = (vid: VideoCardData) => {
    setWatchingVideo(vid);
  };

  const handleDownloadVideo = (vid: VideoCardData) => {
    const mediaUrl = vid.downloadUrl || vid.videoUrl || vid.url;
    const videoName = getVideoTitle(vid);

    if (!mediaUrl) {
      setActionFeedback(
        t.uiText.dashboard.doesNotHaveARenderedFileUrl.replace('{0}', () => String(videoName))
      );
      return;
    }

    const link = document.createElement('a');
    link.href = mediaUrl;
    link.download = `${videoName}.mp4`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setActionFeedback(
      t.uiText.dashboard.startingDownloadFor.replace('{0}', () => String(videoName))
    );
  };

  const handleSelectPublishChannel = (
    vid: VideoCardData,
    channel: PublishChannel
  ) => {
    const videoName = getVideoTitle(vid);
    const socialUrls: Record<PublishChannel, string> = {
      tiktok: 'https://www.tiktok.com/tiktokstudio/upload',
      instagram: 'https://www.instagram.com/',
      youtube: 'https://studio.youtube.com/',
    };
    const channelNames: Record<PublishChannel, string> = {
      tiktok: 'TikTok',
      instagram: 'Instagram Reels',
      youtube: 'YouTube Shorts',
    };

    window.open(socialUrls[channel], '_blank', 'noopener,noreferrer');
    setActionFeedback(
      t.uiText.dashboard.openedFor.replace('{0}', () => String(channelNames[channel])).replace('{1}', () => String(videoName))
    );
  };

  const handleRegenerateVideo = (vid: VideoCardData) => {
    if (!canRegenerateVideo) return;
    const videoName = getVideoTitle(vid);
    setActionFeedback(
      t.uiText.dashboard.regenerationRequestedFor.replace('{0}', () => String(videoName))
    );
  };

  const watchingMediaUrl = watchingVideo ? getMediaUrl(watchingVideo) : '';

  return (
    <div className={styles.shell}>
      <main className={styles.workspaceMain}>
        <CempaiSurfaceAtmosphere variant="workspace" />
        <div className={styles.workspaceInner}>
          <div className={`${styles.headerCard} ${styles.headerVisual}`}>
            <CempaiGlow intensity="low" />
            <div>
              <h1 className={styles.headerTitle}>
                {t.uiText.dashboard.myDashboard}
              </h1>
              <p className={styles.headerSubtitle}>
                {t.uiText.dashboard.videosGeneratedAndSavedToYourAccount}
              </p>
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.secondaryCta}
                onClick={() => setIsUpgradeModalOpen(true)}
              >
                {t.uiText.dashboard.upgradePlan}
              </button>
              <button
                type="button"
                className={styles.primaryCta}
                onClick={onOpenStudioLite}
              >
                {t.uiText.dashboard.newStudioLiteVideo}
              </button>
            </div>
          </div>

          {actionFeedback && (
            <div className={styles.headerCard} role="status">
              <p className={styles.headerSubtitle}>{actionFeedback}</p>
              <button
                type="button"
                className={styles.secondaryCta}
                onClick={() => setActionFeedback(null)}
              >
                {t.uiText.dashboard.dismiss}
              </button>
            </div>
          )}

          <div className={styles.statsGrid}>
            <div className={styles.statCard}>
              <CempaiGlow intensity="low" />
              <span className={styles.statLabel}>
                {t.uiText.dashboard.currentPlan}
              </span>
              <span className={styles.statValue}>
                {planPolicy.label[language === 'es' ? 'es' : 'en']}
              </span>
            </div>

            <div className={styles.statCard}>
              <CempaiGlow intensity="low" />
              <span className={styles.statLabel}>
                {t.uiText.dashboard.availableCredits}
              </span>
              <span className={styles.statValueNeutral}>{credits}</span>
            </div>

            <div className={styles.statCard}>
              <CempaiGlow intensity="low" />
              <span className={styles.statLabel}>
                {t.uiText.dashboard.savedVideos}
              </span>
              <span className={styles.statValueNeutral}>{videos.length}</span>
            </div>

            <div className={styles.statCard}>
              <CempaiGlow intensity="low" />
              <span className={styles.statLabel}>
                {t.uiText.dashboard.accountStatus}
              </span>
              <span className={styles.statValueNeutral}>
                {isAuthenticated
                  ? t.uiText.dashboard.active
                  : t.uiText.dashboard.guest}
              </span>
            </div>
          </div>

          <h2 className={styles.sectionHeading}>
            {t.uiText.dashboard.savedVideos}
          </h2>

          {loadingVideos ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyDesc}>
                {t.uiText.dashboard.loadingYourVideos}
              </p>
            </div>
          ) : videos.length === 0 ? (
            <div className={`${styles.emptyState} ${styles.emptyVisual}`}>
              <CempaiSurfaceAtmosphere />
              <h3 className={styles.emptyTitle}>
                {t.uiText.dashboard.noVideosSavedYet}
              </h3>
              <p className={styles.emptyDesc}>
                {t.uiText.dashboard.createYourFirstVideoInStudioLite}
              </p>
              <button
                type="button"
                className={styles.primaryCta}
                onClick={onOpenStudioLite}
              >
                {t.uiText.dashboard.goToStudioLite}
              </button>
            </div>
          ) : (
            <div className={styles.projectsGrid}>
              {videos.map((vid) => (
                <VideoCard
                  key={vid._id}
                  video={vid}
                  canRegenerate={canRegenerateVideo}
                  onWatch={handleWatchVideo}
                  onDownload={handleDownloadVideo}
                  onSelectPublishChannel={handleSelectPublishChannel}
                  onRegenerate={handleRegenerateVideo}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {watchingVideo && (
        <div
          className={styles.emptyState}
          role="dialog"
          aria-modal="true"
          aria-label={getVideoTitle(watchingVideo)}
        >
          <h3 className={styles.emptyTitle}>{getVideoTitle(watchingVideo)}</h3>

          {watchingMediaUrl ? (
            <video
              src={watchingMediaUrl}
              controls
              autoPlay
              playsInline
              style={{ width: '100%', maxHeight: '420px', borderRadius: '12px' }}
            />
          ) : (
            <p className={styles.emptyDesc}>
              {t.uiText.dashboard.thisVideoEntryIsSavedInYour}
            </p>
          )}

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.secondaryCta}
              onClick={() => setWatchingVideo(null)}
            >
              {t.uiText.dashboard.closePlayer}
            </button>
          </div>
        </div>
      )}

      <UpgrateModal
        isOpen={isUpgradeModalOpen}
        onClose={() => setIsUpgradeModalOpen(false)}
        onSelectPlanAndAuth={handleSelectPlanInModal}
      />
    </div>
  );
}
