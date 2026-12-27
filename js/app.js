/**
 * Baggavalli Doddasomappa Rural Welfare Trust — Multi-Page Site Controller
 * Works seamlessly across index.html, activities.html, story.html, and donate.html.
 * Content is loaded from data/site.json and data/activities.json (managed via Pages CMS).
 */
(function () {
  'use strict';

  var state = {
    site: null,
    activities: [],
    activeCategory: 'All',
    activeActivity: null,
    lightboxPhotos: [],
    lightboxIndex: 0
  };

  var escapeHtml = window.BDRWTMarkdown ? window.BDRWTMarkdown.escapeHtml : function (s) {
    return String(s || '');
  };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function resolveAssetUrl(path) {
    if (!path) return 'villageclass.jpg';
    if (/^(https?:|data:)/i.test(path)) return path;
    return path.replace(/^\/+/, '');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    var parts = String(dateStr).split('-');
    if (parts.length === 3) {
      var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      }
    }
    return dateStr;
  }

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function showToast(message) {
    var toast = document.getElementById('toast');
    var toastText = document.getElementById('toast-text');
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(function () {
      toast.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
      toast.classList.remove('opacity-100', 'translate-y-0');
    }, 2600);
  }

  function copyToClipboard(text, successMsg) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg || 'Copied');
      }).catch(function () {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Copied');
    } catch (e) {
      showToast('Please copy manually');
    }
    document.body.removeChild(ta);
  }

  function getActivityShareUrl(slug) {
    var origin = window.location.origin;
    var pathDir = window.location.pathname.replace(/[^/]*$/, '');
    return origin + pathDir + 'activities.html#activity/' + encodeURIComponent(slug);
  }

  function buildWhatsAppUrl(number, message) {
    var clean = String(number || '').replace(/\D/g, '');
    var base = clean ? 'https://wa.me/' + clean : 'https://wa.me/';
    return base + '?text=' + encodeURIComponent(message);
  }

  function isSafeEmbedUrl(url) {
    return /^https:\/\//i.test(String(url || '').trim());
  }

  /* --------------------------------------------------------------------------
     Data Loading
     -------------------------------------------------------------------------- */
  function loadData() {
    var bust = '?_=' + Date.now();
    return Promise.all([
      fetch('data/site.json' + bust, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('Failed to load site.json');
        return r.json();
      }),
      fetch('data/activities.json' + bust, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('Failed to load activities.json');
        return r.json();
      })
    ]).then(function (results) {
      state.site = results[0] || {};
      var rawActivities = Array.isArray(results[1])
        ? results[1]
        : (results[1] && Array.isArray(results[1].activities) ? results[1].activities : []);

      state.activities = rawActivities
        .filter(function (item) {
          return item && item.published !== false;
        })
        .map(function (item) {
          var copy = Object.assign({}, item);
          copy.slug = copy.slug ? slugify(copy.slug) : slugify(copy.title);
          copy.gallery = Array.isArray(copy.gallery) ? copy.gallery : [];
          copy.highlights = Array.isArray(copy.highlights) ? copy.highlights : [];
          return copy;
        })
        .sort(function (a, b) {
          return String(b.date || '').localeCompare(String(a.date || ''));
        });
    });
  }

  /* --------------------------------------------------------------------------
     Homepage Mission Hero (Trust Mission + Image or Video)
     -------------------------------------------------------------------------- */
  function renderMissionHero() {
    var hero = state.site && state.site.hero;
    var headlineEl = document.getElementById('mission-hero-headline');
    if (!hero || !headlineEl) return;

    var subEl = document.getElementById('mission-hero-subheadline');
    var mediaEl = document.getElementById('mission-hero-media');
    var captionEl = document.getElementById('mission-hero-caption');

    if (hero.headline) headlineEl.textContent = hero.headline;
    if (subEl && hero.subheadline) subEl.textContent = hero.subheadline;
    if (captionEl && hero.caption) captionEl.textContent = hero.caption;

    if (mediaEl) {
      if (hero.videoUrl && String(hero.videoUrl).trim()) {
        var videoSrc = resolveAssetUrl(hero.videoUrl.trim());
        var posterSrc = hero.image ? resolveAssetUrl(hero.image) : '';
        mediaEl.innerHTML =
          '<video autoplay muted loop playsinline' + (posterSrc ? ' poster="' + escapeHtml(posterSrc) + '"' : '') + ' class="w-full h-full object-cover object-center">' +
            '<source src="' + escapeHtml(videoSrc) + '" type="video/mp4" />' +
          '</video>';
      } else if (hero.image) {
        mediaEl.innerHTML =
          '<img src="' + escapeHtml(resolveAssetUrl(hero.image)) + '" alt="' + escapeHtml(hero.imageAlt || hero.headline || 'Baggavalli School') + '" class="w-full h-full object-cover object-center" />';
      }
    }
  }

  /* --------------------------------------------------------------------------
     Activity Cards (Homepage Recent 3 & Full Archive)
     -------------------------------------------------------------------------- */
  var FOCUS_AREAS = ['High School', 'Primary School', 'Village Empowerment'];

  function inferFocusArea(item) {
    if (item.focusArea && FOCUS_AREAS.indexOf(item.focusArea) !== -1) {
      return item.focusArea;
    }
    var cat = String(item.category || '');
    if (cat === 'Primary School') return 'Primary School';
    if (cat === 'Village Empowerment' || cat === 'Health & Hygiene' || cat === 'Community') return 'Village Empowerment';
    return 'High School';
  }

  function buildActivityCardHtml(item, isWindowPane) {
    var photoCount = item.gallery && item.gallery.length ? item.gallery.length : 1;
    var focusArea = inferFocusArea(item);
    var outerClass = isWindowPane
      ? 'activity-card group bg-white flex flex-col cursor-pointer p-5'
      : 'activity-card group bg-white rounded-[4px] overflow-hidden border border-[#e2e2e2] hover:border-[#c4c4c4] flex flex-col cursor-pointer';
    var bodyClass = isWindowPane ? 'pt-4 flex-1 flex flex-col' : 'p-5 flex-1 flex flex-col';
    return (
      '<article class="' + outerClass + '" data-open-activity="' + escapeHtml(item.slug) + '" tabindex="0" role="button" aria-label="Read ' + escapeHtml(item.title) + '">' +
        '<div class="relative aspect-[16/10] overflow-hidden bg-[#f6f6f6]' + (isWindowPane ? ' rounded-[3px]' : '') + '">' +
          '<img src="' + escapeHtml(resolveAssetUrl(item.coverImage)) + '" alt="' + escapeHtml(item.coverAlt || item.title) + '" loading="lazy" class="w-full h-full object-cover" />' +
          '<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-[3px] text-[11px] font-medium bg-[#111111]/80 text-white">' +
            photoCount + (photoCount === 1 ? ' photo' : ' photos') +
          '</span>' +
        '</div>' +
        '<div class="' + bodyClass + '">' +
          '<div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#666666]">' +
            '<span class="font-medium text-[#1e7a44]">' + escapeHtml(focusArea) + '</span>' +
            '<span>&middot;</span>' +
            '<time datetime="' + escapeHtml(item.date || '') + '">' + escapeHtml(formatDate(item.date)) + '</time>' +
          '</div>' +
          '<h3 class="mt-2 font-display text-lg font-medium text-[#111111] group-hover:text-[#1e7a44] transition-colors leading-snug">' +
            escapeHtml(item.title) +
          '</h3>' +
          '<p class="mt-2 text-sm text-[#4a4a4a] leading-relaxed line-clamp-2 flex-1">' +
            escapeHtml(item.summary) +
          '</p>' +
          '<div class="mt-4 pt-3.5 border-t border-[#ebebeb] flex items-center justify-between text-xs font-medium text-[#111111] group-hover:text-[#1e7a44]">' +
            '<span class="truncate pr-2">' + (item.category ? escapeHtml(item.category) : 'Read story') + '</span>' +
            '<span class="flex-shrink-0">Read &rarr;</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function buildEmptyPostPlaceholderCard(areaLabel, compact) {
    if (compact) {
      return (
        '<div class="rounded-[4px] border border-dashed border-[#d4d4d4] bg-[#fafafa] p-4 flex flex-col justify-between min-h-[148px]">' +
          '<div>' +
            '<div class="flex items-center gap-1.5 text-[11px] text-[#888888]">' +
              '<span class="font-medium text-[#1e7a44]">' + escapeHtml(areaLabel) + '</span>' +
              '<span>&middot;</span>' +
              '<span>Upcoming post</span>' +
            '</div>' +
            '<div class="mt-2.5 h-3.5 w-4/5 rounded-[2px] bg-[#eaeaea]"></div>' +
            '<div class="mt-2 h-3 w-3/5 rounded-[2px] bg-[#efefef]"></div>' +
          '</div>' +
          '<p class="mt-4 text-xs text-[#666666]">New stories from <strong>' + escapeHtml(areaLabel) + '</strong> will appear here soon.</p>' +
        '</div>'
      );
    }

    return (
      '<div class="rounded-[4px] border border-dashed border-[#d4d4d4] bg-[#fafafa] overflow-hidden flex flex-col">' +
        '<div class="aspect-[16/10] bg-[#f2f2f2] flex flex-col items-center justify-center text-[#888888] p-6">' +
          '<svg class="w-7 h-7 opacity-60" fill="none" stroke="currentColor" stroke-width="1.4" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>' +
          '<span class="mt-2 text-xs font-medium">Photo placeholder</span>' +
        '</div>' +
        '<div class="p-5 flex-1 flex flex-col">' +
          '<div class="flex items-center gap-2 text-xs text-[#666666]">' +
            '<span class="font-medium text-[#1e7a44]">' + escapeHtml(areaLabel) + '</span>' +
            '<span>&middot;</span>' +
            '<span>Coming soon</span>' +
          '</div>' +
          '<div class="mt-3 h-4 w-5/6 rounded-[2px] bg-[#eaeaea]"></div>' +
          '<div class="mt-2.5 h-3 w-full rounded-[2px] bg-[#f0f0f0]"></div>' +
          '<div class="mt-1.5 h-3 w-2/3 rounded-[2px] bg-[#f0f0f0]"></div>' +
          '<div class="mt-5 pt-3.5 border-t border-[#ebebeb] flex items-center justify-between text-xs text-[#666666]">' +
            '<span>Updates coming soon</span>' +
            '<a href="donate.html" class="font-medium text-[#1e7a44] hover:text-[#111111]">Support this area &rarr;</a>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function bindActivityCardClicks(container) {
    container.querySelectorAll('[data-open-activity]').forEach(function (card) {
      card.addEventListener('click', function () {
        openActivityModal(this.getAttribute('data-open-activity'));
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openActivityModal(this.getAttribute('data-open-activity'));
        }
      });
    });
  }

  function renderRecentActivities() {
    var grid = document.getElementById('recent-activities-grid');
    if (!grid) return;

    var recent = state.activities.slice(0, 3);
    if (!recent.length) {
      grid.innerHTML = '<p class="col-span-full p-6 text-sm text-[#4a4a4a]">No activities published yet.</p>';
      return;
    }

    grid.innerHTML = recent.map(function (item) {
      return buildActivityCardHtml(item, true);
    }).join('');
    bindActivityCardClicks(grid);
  }

  function renderCategoryFilters() {
    var container = document.getElementById('activity-filters');
    if (!container) return;

    // Always show All + the 3 core Focus Areas so visitors can view posts per Focus Area
    var filterTabs = ['All'].concat(FOCUS_AREAS);

    container.innerHTML = filterTabs.map(function (area) {
      var active = area === state.activeCategory;
      var count = area === 'All'
        ? state.activities.length
        : state.activities.filter(function (a) { return inferFocusArea(a) === area; }).length;
      return (
        '<button type="button" data-category="' + escapeHtml(area) + '" ' +
        'class="filter-pill px-3.5 py-1.5 rounded-[4px] text-sm font-medium border border-[#d4d4d4] bg-white text-[#4a4a4a] hover:border-[#111111] hover:text-[#111111] cursor-pointer ' +
        (active ? 'is-active' : '') + '">' +
          escapeHtml(area) +
          ' <span class="ml-1 opacity-60 text-xs">' + count + '</span>' +
        '</button>'
      );
    }).join('');

    container.querySelectorAll('[data-category]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activeCategory = this.getAttribute('data-category');
        if (window.history && window.history.replaceState) {
          var nextUrl = state.activeCategory === 'All'
            ? window.location.pathname
            : window.location.pathname + '?area=' + encodeURIComponent(state.activeCategory);
          history.replaceState(null, '', nextUrl);
        }
        renderCategoryFilters();
        renderActivitiesGrid();
      });
    });
  }

  function renderActivitiesGrid() {
    var grid = document.getElementById('activities-grid');
    if (!grid) return;

    var items = state.activeCategory === 'All'
      ? state.activities
      : state.activities.filter(function (a) { return inferFocusArea(a) === state.activeCategory; });

    if (!items.length) {
      var areaName = state.activeCategory === 'All' ? 'School Activities' : state.activeCategory;
      grid.innerHTML =
        '<div class="col-span-full p-6 rounded-[4px] bg-[#f6f6f6] border border-[#e2e2e2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">' +
          '<div>' +
            '<p class="font-display text-lg font-medium text-[#111111]">No ' + escapeHtml(areaName) + ' stories published yet</p>' +
            '<p class="text-sm text-[#4a4a4a] mt-1">New updates and photo galleries from <strong>' + escapeHtml(areaName) + '</strong> will appear here as programs are documented.</p>' +
          '</div>' +
          '<div class="flex flex-wrap gap-2.5 flex-shrink-0">' +
            '<a href="donate.html" class="px-4 py-2 rounded-[4px] bg-[#1e7a44] hover:bg-[#166035] text-white text-xs font-medium transition-colors">Support ' + escapeHtml(areaName) + ' &rarr;</a>' +
            '<button type="button" id="reset-area-filter-btn" class="px-4 py-2 rounded-[4px] bg-white border border-[#d4d4d4] hover:border-[#111111] text-[#111111] text-xs font-medium cursor-pointer">View all stories</button>' +
          '</div>' +
        '</div>' +
        buildEmptyPostPlaceholderCard(areaName, false) +
        buildEmptyPostPlaceholderCard(areaName, false) +
        buildEmptyPostPlaceholderCard(areaName, false);

      var resetBtn = document.getElementById('reset-area-filter-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          state.activeCategory = 'All';
          if (window.history && window.history.replaceState) {
            history.replaceState(null, '', window.location.pathname);
          }
          renderCategoryFilters();
          renderActivitiesGrid();
        });
      }
      return;
    }

    grid.innerHTML = items.map(function (item) {
      return buildActivityCardHtml(item, false);
    }).join('');
    bindActivityCardClicks(grid);
  }

  /* --------------------------------------------------------------------------
     Instagram Feed Strip (Live Embed or Curated Photo Mosaic)
     -------------------------------------------------------------------------- */
  function renderInstagramFeed() {
    var container = document.getElementById('instagram-feed-container');
    if (!container) return;

    var ig = (state.site && state.site.instagram) || {};
    var handleEl = document.getElementById('ig-handle');
    var followLink = document.getElementById('ig-follow-link');
    var followLabel = document.getElementById('ig-follow-label');

    if (handleEl && ig.handle) {
      handleEl.textContent = ig.handle;
    }

    if (followLink && ig.profileUrl && isSafeEmbedUrl(ig.profileUrl)) {
      followLink.href = ig.profileUrl;
      followLink.target = '_blank';
      followLink.rel = 'noopener noreferrer';
      if (followLabel) followLabel.textContent = 'Follow on Instagram';
    }

    // 1. Live Instagram widget embed if configured in CMS
    if (ig.embedUrl && isSafeEmbedUrl(ig.embedUrl)) {
      container.innerHTML =
        '<div class="rounded-[6px] overflow-hidden border border-[#e5e5e5] bg-white">' +
          '<iframe src="' + escapeHtml(ig.embedUrl) + '" title="Instagram feed for Baggavalli Rural Welfare Trust" loading="lazy" class="w-full min-h-[420px] border-0"></iframe>' +
        '</div>';
      return;
    }

    // 2. Curated editorial 4-square photo strip built from recent activity galleries
    var tiles = [];
    var seen = {};
    state.activities.forEach(function (act) {
      var list = act.gallery && act.gallery.length
        ? act.gallery
        : [{ photo: act.coverImage, caption: act.title }];
      list.forEach(function (g) {
        var src = resolveAssetUrl(g.photo);
        if (!seen[src] && tiles.length < 4) {
          seen[src] = true;
          tiles.push({
            src: src,
            caption: g.caption || act.title,
            category: act.category || 'Baggavalli',
            slug: act.slug
          });
        }
      });
    });

    if (!tiles.length) return;

    container.innerHTML =
      '<div class="border border-[#e2e2e2] rounded-[4px] bg-white grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[#e2e2e2] overflow-hidden">' +
        tiles.map(function (t) {
          return (
            '<button type="button" data-ig-slug="' + escapeHtml(t.slug) + '" class="ig-tile group relative aspect-square overflow-hidden bg-[#f6f6f6] text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#1e7a44]">' +
              '<img src="' + escapeHtml(t.src) + '" alt="' + escapeHtml(t.caption) + '" loading="lazy" class="w-full h-full object-cover" />' +
              '<div class="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#111111]/85 via-[#111111]/45 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">' +
                '<span class="block text-[10px] font-medium text-[#5ec285]">' + escapeHtml(t.category) + '</span>' +
                '<span class="block text-xs text-white line-clamp-2 leading-snug mt-0.5">' + escapeHtml(t.caption) + '</span>' +
              '</div>' +
            '</button>'
          );
        }).join('') +
      '</div>';

    container.querySelectorAll('[data-ig-slug]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openActivityModal(this.getAttribute('data-ig-slug'));
      });
    });
  }

  /* --------------------------------------------------------------------------
     Activity Detail Modal + Photo Gallery + Lightbox
     -------------------------------------------------------------------------- */
  var originalDocumentTitle = document.title;

  function openActivityModal(slug, skipHashUpdate) {
    var modal = document.getElementById('activity-modal');
    if (!modal) {
      window.location.href = 'activities.html#activity/' + encodeURIComponent(slug);
      return;
    }

    var activity = state.activities.find(function (a) { return a.slug === slug; });
    if (!activity) return;

    state.activeActivity = activity;

    var photos = activity.gallery && activity.gallery.length
      ? activity.gallery.map(function (g) {
          return { src: resolveAssetUrl(g.photo), caption: g.caption || activity.title };
        })
      : [{ src: resolveAssetUrl(activity.coverImage), caption: activity.coverAlt || activity.title }];

    state.lightboxPhotos = photos;

    document.getElementById('modal-category').textContent = inferFocusArea(activity) + (activity.category ? ' · ' + activity.category : '');
    document.getElementById('modal-date').textContent = formatDate(activity.date);
    document.getElementById('modal-title').textContent = activity.title;
    document.getElementById('modal-location').textContent = activity.location || (state.site && state.site.schoolName) || 'Baggavalli';

    var badgeEl = document.getElementById('modal-highlight-badge');
    if (badgeEl) {
      if (activity.highlightBadge) {
        badgeEl.textContent = activity.highlightBadge;
        badgeEl.classList.remove('hidden');
      } else {
        badgeEl.classList.add('hidden');
      }
    }

    var coverImg = document.getElementById('modal-cover-img');
    coverImg.src = resolveAssetUrl(activity.coverImage);
    coverImg.alt = activity.coverAlt || activity.title;
    coverImg.onclick = function () { openLightbox(0); };

    var highlightsWrap = document.getElementById('modal-highlights-wrap');
    var highlightsList = document.getElementById('modal-highlights-list');
    if (activity.highlights && activity.highlights.length) {
      highlightsWrap.classList.remove('hidden');
      highlightsList.innerHTML = activity.highlights.map(function (h) {
        return (
          '<li class="flex items-start gap-2.5 text-sm text-[#111111]">' +
            '<span class="w-1.5 h-1.5 rounded-full bg-[#1e7a44] mt-2 flex-shrink-0"></span>' +
            '<span>' + escapeHtml(h) + '</span>' +
          '</li>'
        );
      }).join('');
    } else {
      highlightsWrap.classList.add('hidden');
    }

    var storyEl = document.getElementById('modal-story');
    storyEl.innerHTML = window.BDRWTMarkdown
      ? window.BDRWTMarkdown.render(activity.story || activity.summary)
      : '<p>' + escapeHtml(activity.story || activity.summary) + '</p>';

    var galleryWrap = document.getElementById('modal-gallery-wrap');
    var galleryGrid = document.getElementById('modal-gallery-grid');
    if (photos.length > 0) {
      galleryWrap.classList.remove('hidden');
      galleryGrid.innerHTML = photos.map(function (p, idx) {
        return (
          '<figure class="group relative rounded-[4px] overflow-hidden bg-[#f6f6f6] border border-[#e5e5e5] cursor-zoom-in" data-lightbox-idx="' + idx + '" tabindex="0" role="button" aria-label="View photo ' + (idx + 1) + ' fullscreen">' +
            '<div class="aspect-[4/3] overflow-hidden">' +
              '<img src="' + escapeHtml(p.src) + '" alt="' + escapeHtml(p.caption) + '" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />' +
            '</div>' +
            (p.caption
              ? '<figcaption class="p-3 text-xs text-[#4a4a4a] leading-snug bg-[#ffffff]">' + escapeHtml(p.caption) + '</figcaption>'
              : '') +
          '</figure>'
        );
      }).join('');

      galleryGrid.querySelectorAll('[data-lightbox-idx]').forEach(function (fig) {
        fig.addEventListener('click', function () {
          openLightbox(Number(this.getAttribute('data-lightbox-idx')));
        });
        fig.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLightbox(Number(this.getAttribute('data-lightbox-idx')));
          }
        });
      });
    } else {
      galleryWrap.classList.add('hidden');
    }

    var shareUrl = getActivityShareUrl(activity.slug);
    var waShareBtn = document.getElementById('modal-share-whatsapp');
    if (waShareBtn) {
      var waText = activity.title + ' — Baggavalli Doddasomappa Rural Welfare Trust\n' + shareUrl;
      waShareBtn.href = 'https://wa.me/?text=' + encodeURIComponent(waText);
    }

    var copyLinkBtn = document.getElementById('modal-copy-link');
    if (copyLinkBtn) {
      copyLinkBtn.onclick = function () {
        copyToClipboard(shareUrl, 'Activity link copied');
      };
    }

    var supportBtn = document.getElementById('modal-support-btn');
    if (supportBtn) {
      supportBtn.href = 'donate.html?cause=' + encodeURIComponent('Sponsor a School Event or Celebration') + '&activity=' + encodeURIComponent(activity.title);
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    var scrollContainer = document.getElementById('activity-modal-scroll');
    if (scrollContainer) scrollContainer.scrollTop = 0;

    document.title = activity.title + ' — Baggavalli Rural Welfare Trust';

    if (!skipHashUpdate) {
      history.replaceState(null, '', '#activity/' + encodeURIComponent(activity.slug));
    }
  }

  function closeActivityModal() {
    var modal = document.getElementById('activity-modal');
    if (!modal || !state.activeActivity) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    state.activeActivity = null;
    document.title = originalDocumentTitle;
    var lb = document.getElementById('lightbox-modal');
    if (!lb || !lb.classList.contains('is-open')) {
      document.body.style.overflow = '';
    }
    if (window.location.hash.indexOf('#activity/') === 0) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  function openLightbox(index) {
    var lb = document.getElementById('lightbox-modal');
    if (!lb || !state.lightboxPhotos.length) return;
    state.lightboxIndex = (index + state.lightboxPhotos.length) % state.lightboxPhotos.length;
    renderLightboxPhoto();
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function renderLightboxPhoto() {
    var photo = state.lightboxPhotos[state.lightboxIndex];
    if (!photo) return;
    var img = document.getElementById('lightbox-img');
    var caption = document.getElementById('lightbox-caption');
    var counter = document.getElementById('lightbox-counter');
    img.src = photo.src;
    img.alt = photo.caption || '';
    caption.textContent = photo.caption || '';
    counter.textContent = (state.lightboxIndex + 1) + ' / ' + state.lightboxPhotos.length;

    var navVisible = state.lightboxPhotos.length > 1;
    document.getElementById('lightbox-prev').style.display = navVisible ? 'flex' : 'none';
    document.getElementById('lightbox-next').style.display = navVisible ? 'flex' : 'none';
  }

  function closeLightbox() {
    var lb = document.getElementById('lightbox-modal');
    if (!lb) return;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    if (!state.activeActivity) {
      document.body.style.overflow = '';
    }
  }

  /* --------------------------------------------------------------------------
     Site Settings, Story Transparency & Donate Page Binding
     -------------------------------------------------------------------------- */
  function renderSiteSettings() {
    var site = state.site;
    if (!site) return;

    // Transparency (story.html)
    if (site.transparency) {
      var regEl = document.getElementById('transparency-reg');
      var taxEl = document.getElementById('transparency-tax');
      var dirEl = document.getElementById('transparency-direct');
      if (regEl) regEl.textContent = site.transparency.registrationNote || '';
      if (taxEl) taxEl.textContent = site.transparency.taxBenefitNote || '';
      if (dirEl) dirEl.textContent = site.transparency.directImpactNote || '';
    }

    // Donate page bindings
    var donation = site.donation || {};
    var donateHeading = document.getElementById('donate-heading');
    var donateIntro = document.getElementById('donate-intro');
    if (donateHeading && donation.heading) donateHeading.textContent = donation.heading;
    if (donateIntro && donation.intro) donateIntro.textContent = donation.intro;

    var causesContainer = document.getElementById('donation-causes');
    var purposeSelect = document.getElementById('donor-purpose');
    if (causesContainer && Array.isArray(donation.causes)) {
      causesContainer.innerHTML = donation.causes.map(function (cause) {
        return (
          '<button type="button" data-cause-title="' + escapeHtml(cause.title) + '" ' +
          'class="cause-card text-left p-5 rounded-[6px] bg-white border border-[#e5e5e5] hover:border-[#1e7a44] focus:outline-none focus:ring-2 focus:ring-[#1e7a44]/30 cursor-pointer">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="text-xs font-medium text-[#1e7a44]">' + escapeHtml(cause.tag || 'Support') + '</span>' +
              '<span class="text-xs text-[#666666]">Select &rarr;</span>' +
            '</div>' +
            '<h3 class="mt-2 font-display text-base font-medium text-[#111111]">' + escapeHtml(cause.title) + '</h3>' +
            '<p class="mt-1.5 text-sm text-[#4a4a4a] leading-relaxed">' + escapeHtml(cause.description) + '</p>' +
          '</button>'
        );
      }).join('');

      if (purposeSelect) {
        var opts = donation.causes.map(function (c) {
          return '<option value="' + escapeHtml(c.title) + '">' + escapeHtml(c.title) + '</option>';
        });
        opts.push('<option value="General School Welfare Fund">General School Welfare Fund</option>');
        opts.push('<option value="Volunteer / Visit the School">Volunteer / Visit the School</option>');
        purposeSelect.innerHTML = opts.join('');
      }

      causesContainer.querySelectorAll('[data-cause-title]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var title = this.getAttribute('data-cause-title');
          causesContainer.querySelectorAll('.cause-card').forEach(function (c) {
            c.classList.remove('is-selected');
          });
          this.classList.add('is-selected');
          prefillDonationForm(title);
          var formCard = document.getElementById('donation-form-card');
          if (formCard && window.innerWidth < 1024) {
            formCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });

      // Apply query params if linked from an activity modal
      applyDonateQueryParams();
    }

    // Contact Details
    var contact = site.contact || {};
    var emailLink = document.getElementById('contact-email-link');
    var emailCopyBtn = document.getElementById('contact-email-copy');
    var phoneLink = document.getElementById('contact-phone-link');
    var phoneDisplay = document.getElementById('contact-phone-display');
    var waBtn = document.getElementById('contact-whatsapp-btn');
    var locationEl = document.getElementById('contact-location');
    var hoursEl = document.getElementById('contact-hours');

    if (emailLink && contact.email) {
      emailLink.textContent = contact.email;
      emailLink.href = 'mailto:' + contact.email + '?subject=' + encodeURIComponent('Donation / Support Inquiry — Baggavalli Rural Welfare Trust');
    }
    if (emailCopyBtn && contact.email) {
      emailCopyBtn.onclick = function () {
        copyToClipboard(contact.email, 'Email copied');
      };
    }
    if (phoneLink && contact.phoneDisplay) {
      if (phoneDisplay) phoneDisplay.textContent = contact.phoneDisplay;
      phoneLink.href = 'tel:' + (contact.phoneRaw || contact.phoneDisplay);
    }
    if (waBtn) {
      waBtn.href = buildWhatsAppUrl(
        contact.whatsappNumber,
        'Namaste! I visited baggavallitrust.org and would like to know how I can support the students and school in Baggavalli.'
      );
    }
    if (locationEl) {
      locationEl.textContent = (site.schoolName ? site.schoolName + ', ' : '') + (site.location || 'Baggavalli, Karnataka');
    }
    if (hoursEl && contact.officeHours) {
      hoursEl.textContent = contact.officeHours;
    }

    // Bank / UPI Details
    var bankDetailsCard = document.getElementById('bank-details-card');
    var bankRequestNote = document.getElementById('bank-request-note');
    if (bankDetailsCard) {
      if (donation.showBankDetails) {
        bankDetailsCard.classList.remove('hidden');
        document.getElementById('bank-account-name').textContent = donation.accountName || '';
        document.getElementById('bank-name').textContent = (donation.bankName || '') + (donation.branch ? ' (' + donation.branch + ')' : '');
        document.getElementById('bank-account-number').textContent = donation.accountNumber || '';
        document.getElementById('bank-ifsc').textContent = donation.ifscCode || '';
        var upiWrap = document.getElementById('bank-upi-wrap');
        if (donation.upiId && upiWrap) {
          upiWrap.classList.remove('hidden');
          document.getElementById('bank-upi-id').textContent = donation.upiId;
        }
        document.getElementById('copy-acc-btn').onclick = function () {
          copyToClipboard(donation.accountNumber, 'Account number copied');
        };
        document.getElementById('copy-ifsc-btn').onclick = function () {
          copyToClipboard(donation.ifscCode, 'IFSC code copied');
        };
        var copyUpiBtn = document.getElementById('copy-upi-btn');
        if (copyUpiBtn) {
          copyUpiBtn.onclick = function () {
            copyToClipboard(donation.upiId, 'UPI ID copied');
          };
        }
        if (bankRequestNote) bankRequestNote.classList.add('hidden');
      } else {
        bankDetailsCard.classList.add('hidden');
        if (bankRequestNote) bankRequestNote.classList.remove('hidden');
      }
    }

    // Footer Social Links
    var socialWrap = document.getElementById('footer-social');
    if (socialWrap) {
      var social = site.social || {};
      var links = [];
      var igUrl = social.instagram || (site.instagram && site.instagram.profileUrl);
      if (igUrl) {
        links.push('<a href="' + escapeHtml(igUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="Instagram" class="p-2 rounded-[4px] bg-white/10 hover:bg-[#1e7a44] text-white transition-colors"><svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.75" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg></a>');
      }
      if (social.facebook) {
        links.push('<a href="' + escapeHtml(social.facebook) + '" target="_blank" rel="noopener noreferrer" aria-label="Facebook" class="p-2 rounded-[4px] bg-white/10 hover:bg-[#1e7a44] text-white transition-colors"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/></svg></a>');
      }
      if (social.youtube) {
        links.push('<a href="' + escapeHtml(social.youtube) + '" target="_blank" rel="noopener noreferrer" aria-label="YouTube" class="p-2 rounded-[4px] bg-white/10 hover:bg-[#1e7a44] text-white transition-colors"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 00.5 6.2 31.3 31.3 0 000 12a31.3 31.3 0 00.5 5.8 3 3 0 002.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 002.1-2.1c.4-1.9.5-3.8.5-5.8s-.1-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg></a>');
      }
      socialWrap.innerHTML = links.join('');
    }
  }

  function applyDonateQueryParams() {
    if (!window.URLSearchParams) return;
    var params = new URLSearchParams(window.location.search);
    var cause = params.get('cause');
    var activityTitle = params.get('activity');
    if (cause || activityTitle) {
      var note = activityTitle
        ? 'Inspired by "' + activityTitle + '", I would like to contribute toward future student activities in Baggavalli.'
        : '';
      prefillDonationForm(cause, note);
    }
  }

  function prefillDonationForm(purpose, note) {
    var select = document.getElementById('donor-purpose');
    var msg = document.getElementById('donor-message');
    if (select && purpose) {
      var matched = Array.from(select.options).some(function (opt) {
        if (opt.value === purpose) {
          select.value = purpose;
          return true;
        }
        return false;
      });
      if (!matched) {
        var opt = document.createElement('option');
        opt.value = purpose;
        opt.textContent = purpose;
        select.appendChild(opt);
        select.value = purpose;
      }
    }
    if (msg && note) {
      msg.value = note;
    }
  }

  /* --------------------------------------------------------------------------
     Donation Form Submission
     -------------------------------------------------------------------------- */
  function setupDonationForm() {
    var form = document.getElementById('donation-inquiry-form');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var name = document.getElementById('donor-name').value.trim();
      var email = document.getElementById('donor-email').value.trim();
      var phone = document.getElementById('donor-phone').value.trim();
      var purpose = document.getElementById('donor-purpose').value;
      var message = document.getElementById('donor-message').value.trim();

      var statusBox = document.getElementById('form-status-box');
      var submitBtn = document.getElementById('donor-submit-btn');
      var contact = (state.site && state.site.contact) || {};
      var endpoint = (contact.formEndpoint || '').trim();

      var formattedSummary =
        'Namaste BDRWT Trustees,\n\n' +
        'Name: ' + name + '\n' +
        (email ? 'Email: ' + email + '\n' : '') +
        (phone ? 'Phone / WhatsApp: ' + phone + '\n' : '') +
        'Interest: ' + purpose + '\n' +
        (message ? 'Message: ' + message + '\n' : '') +
        '\nSent via baggavallitrust.org';

      if (endpoint) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';

        fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            name: name,
            email: email,
            phone: phone,
            purpose: purpose,
            message: message,
            _subject: 'Donation / Support Inquiry — ' + purpose
          })
        })
          .then(function (res) {
            if (!res.ok) throw new Error('Submission failed');
            form.reset();
            statusBox.classList.remove('hidden');
            statusBox.innerHTML =
              '<div class="p-4 rounded-[4px] bg-[#edf4ef] border border-[#1e7a44]/30 text-[#166035]">' +
                '<p class="font-medium">Thank you, ' + escapeHtml(name) + '.</p>' +
                '<p class="text-sm mt-1">Your inquiry has been sent to our trustees. We will reach out shortly.</p>' +
              '</div>';
          })
          .catch(function () {
            showDirectHandoff(statusBox, name, purpose, formattedSummary, contact);
          })
          .finally(function () {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send donation inquiry';
          });
      } else {
        showDirectHandoff(statusBox, name, purpose, formattedSummary, contact);
      }
    });
  }

  function showDirectHandoff(statusBox, name, purpose, formattedSummary, contact) {
    var waHref = buildWhatsAppUrl(contact.whatsappNumber, formattedSummary);
    var mailHref = 'mailto:' + encodeURIComponent(contact.email || 'contact@baggavallitrust.org') +
      '?subject=' + encodeURIComponent('Donation / Support Inquiry: ' + purpose) +
      '&body=' + encodeURIComponent(formattedSummary);

    statusBox.classList.remove('hidden');
    statusBox.innerHTML =
      '<div class="p-5 rounded-[4px] bg-[#edf4ef] border border-[#1e7a44]/25 text-[#111111]">' +
        '<p class="font-medium text-[#166035]">Thank you, ' + escapeHtml(name) + '. Your inquiry is ready to send.</p>' +
        '<p class="text-sm text-[#4a4a4a] mt-1">Choose a channel below to reach our trustees directly with your details:</p>' +
        '<div class="mt-4 flex flex-wrap gap-2">' +
          '<a href="' + escapeHtml(waHref) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center px-4 py-2 rounded-[4px] bg-[#1e7a44] hover:bg-[#166035] text-white text-xs font-medium transition-colors">' +
            'Send on WhatsApp' +
          '</a>' +
          '<a href="' + escapeHtml(mailHref) + '" class="inline-flex items-center px-4 py-2 rounded-[4px] bg-[#111111] hover:bg-[#262626] text-white text-xs font-medium transition-colors">' +
            'Open in Email' +
          '</a>' +
          '<button type="button" id="copy-inquiry-text-btn" class="inline-flex items-center px-3.5 py-2 rounded-[4px] bg-white border border-[#d4d4d4] hover:border-[#111111] text-[#111111] text-xs font-medium transition-colors cursor-pointer">' +
            'Copy message' +
          '</button>' +
        '</div>' +
      '</div>';

    var copyBtn = document.getElementById('copy-inquiry-text-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        copyToClipboard(formattedSummary, 'Inquiry copied');
      });
    }
    statusBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* --------------------------------------------------------------------------
     Global UI Listeners & Deep Linking
     -------------------------------------------------------------------------- */
  function setupEventListeners() {
    var header = document.getElementById('site-header');
    if (header) {
      var updateHeaderBorder = function () {
        if (window.scrollY > 8) {
          header.classList.remove('border-transparent');
          header.classList.add('border-[#e8e8e8]');
        } else {
          header.classList.add('border-transparent');
          header.classList.remove('border-[#e8e8e8]');
        }
      };
      updateHeaderBorder();
      window.addEventListener('scroll', updateHeaderBorder, { passive: true });
    }

    var menuBtn = document.getElementById('mobile-menu-button');
    var mobileMenu = document.getElementById('mobile-menu');
    if (menuBtn && mobileMenu) {
      menuBtn.addEventListener('click', function () {
        var expanded = menuBtn.getAttribute('aria-expanded') === 'true';
        menuBtn.setAttribute('aria-expanded', String(!expanded));
        mobileMenu.classList.toggle('hidden');
      });
      mobileMenu.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          mobileMenu.classList.add('hidden');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    var modal = document.getElementById('activity-modal');
    var modalCloseBtn = document.getElementById('activity-modal-close');
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeActivityModal);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeActivityModal();
      });
    }

    var lb = document.getElementById('lightbox-modal');
    var lbClose = document.getElementById('lightbox-close');
    var lbPrev = document.getElementById('lightbox-prev');
    var lbNext = document.getElementById('lightbox-next');
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    if (lbPrev) {
      lbPrev.addEventListener('click', function (e) {
        e.stopPropagation();
        openLightbox(state.lightboxIndex - 1);
      });
    }
    if (lbNext) {
      lbNext.addEventListener('click', function (e) {
        e.stopPropagation();
        openLightbox(state.lightboxIndex + 1);
      });
    }
    if (lb) {
      lb.addEventListener('click', function (e) {
        if (e.target === lb) closeLightbox();
      });
    }

    document.addEventListener('keydown', function (e) {
      var lbOpen = lb && lb.classList.contains('is-open');
      if (lbOpen) {
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') openLightbox(state.lightboxIndex - 1);
        else if (e.key === 'ArrowRight') openLightbox(state.lightboxIndex + 1);
        return;
      }
      if (state.activeActivity && e.key === 'Escape') {
        closeActivityModal();
      }
    });

    var yearEl = document.getElementById('footer-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    window.addEventListener('hashchange', handleDeepLink);
  }

  function handleDeepLink() {
    var hash = window.location.hash || '';
    var match = hash.match(/^#activity\/(.+)$/);
    if (match) {
      var slug = decodeURIComponent(match[1]);
      openActivityModal(slug, true);
    }
  }

  /* --------------------------------------------------------------------------
     Impact at a Glance, Our Work Related Stories, Leadership, Voices & Supporters
     -------------------------------------------------------------------------- */
  function renderImpactStats() {
    var grid = document.getElementById('impact-stats-grid');
    var stats = state.site && state.site.impactStats;
    if (!grid || !Array.isArray(stats)) return;

    grid.innerHTML = stats.map(function (stat, idx) {
      var pad = idx === 0 ? 'lg:pr-7' : (idx === stats.length - 1 ? 'lg:pl-7' : 'lg:px-7');
      return (
        '<div class="' + pad + '">' +
          '<div class="font-display text-2xl sm:text-3xl font-medium text-[#111111]">' + escapeHtml(stat.value) + '</div>' +
          '<div class="mt-1 text-xs font-semibold text-[#1e7a44]">' + escapeHtml(stat.label) + '</div>' +
          '<p class="mt-1.5 text-xs sm:text-sm text-[#4a4a4a] leading-relaxed">' + escapeHtml(stat.detail) + '</p>' +
        '</div>'
      );
    }).join('');
  }

  function renderWorkFocusStories() {
    var groups = [
      { id: 'work-highschool-stories', area: 'High School' },
      { id: 'work-primaryschool-stories', area: 'Primary School' },
      { id: 'work-village-stories', area: 'Village Empowerment' }
    ];

    groups.forEach(function (group) {
      var container = document.getElementById(group.id);
      if (!container) return;

      var matched = state.activities.filter(function (a) {
        return inferFocusArea(a) === group.area;
      }).slice(0, 2);

      if (!matched.length) {
        container.innerHTML =
          buildEmptyPostPlaceholderCard(group.area, true) +
          buildEmptyPostPlaceholderCard(group.area, true);
        return;
      }

      var cardsHtml = matched.map(function (item) {
        return (
          '<article class="activity-card group bg-white rounded-[4px] border border-[#e2e2e2] hover:border-[#b8b8b8] p-4 flex flex-col justify-between cursor-pointer" data-open-activity="' + escapeHtml(item.slug) + '" tabindex="0" role="button" aria-label="Read ' + escapeHtml(item.title) + '">' +
            '<div>' +
              '<div class="flex items-center gap-1.5 text-[11px] text-[#666666]">' +
                '<span class="font-medium text-[#1e7a44]">' + escapeHtml(item.category || group.area) + '</span>' +
                '<span>&middot;</span>' +
                '<span>' + escapeHtml(formatDate(item.date)) + '</span>' +
              '</div>' +
              '<h3 class="mt-1.5 font-display text-base font-medium text-[#111111] group-hover:text-[#1e7a44] transition-colors leading-snug">' + escapeHtml(item.title) + '</h3>' +
            '</div>' +
            '<span class="mt-3 text-xs font-medium text-[#111111] group-hover:text-[#1e7a44]">Read story &rarr;</span>' +
          '</article>'
        );
      });

      // If only 1 post exists for this focus area, show a clean placeholder in the 2nd slot
      if (matched.length === 1) {
        cardsHtml.push(buildEmptyPostPlaceholderCard(group.area, true));
      }

      container.innerHTML = cardsHtml.join('');
      bindActivityCardClicks(container);
    });
  }

  function getInitials(name) {
    return String(name || '')
      .replace(/\b(Mr\.|Mrs\.|Ms\.|Smt\.|Dr\.|Lt|Gen|\(Retd\.\)|\(Placeholder\)|\(Sample\))\b/gi, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(function (w) { return w[0].toUpperCase(); })
      .join('') || 'BT';
  }

  function renderLeadership() {
    var grid = document.getElementById('leadership-grid');
    var people = state.site && state.site.leadership;
    if (!grid || !Array.isArray(people)) return;

    grid.innerHTML = people.map(function (person) {
      var portrait = person.photo
        ? '<img src="' + escapeHtml(resolveAssetUrl(person.photo)) + '" alt="' + escapeHtml(person.name) + '" loading="lazy" class="w-full h-full object-cover" />'
        : '<div class="w-full h-full flex flex-col items-center justify-center bg-[#f2f2f2] text-[#777777]">' +
            '<div class="w-14 h-14 rounded-full bg-white border border-[#dedede] flex items-center justify-center font-display text-base font-medium text-[#111111]">' + escapeHtml(getInitials(person.name)) + '</div>' +
          '</div>';

      return (
        '<div class="rounded-[4px] bg-white border border-[#e2e2e2] overflow-hidden flex flex-col">' +
          '<div class="aspect-[4/3] bg-[#f2f2f2] border-b border-[#ebebeb] overflow-hidden">' +
            portrait +
          '</div>' +
          '<div class="p-5 flex-1 flex flex-col">' +
            '<h3 class="font-display text-base font-medium text-[#111111] leading-snug">' + escapeHtml(person.name) + '</h3>' +
            '<p class="text-xs font-medium text-[#1e7a44] mt-0.5">' + escapeHtml(person.role || '') + '</p>' +
            (person.bio ? '<p class="mt-3 text-sm text-[#4a4a4a] leading-relaxed">' + escapeHtml(person.bio) + '</p>' : '') +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderVoices() {
    var grid = document.getElementById('voices-grid');
    var voices = state.site && state.site.voices;
    if (!grid || !Array.isArray(voices)) return;

    grid.innerHTML = voices.map(function (v) {
      var avatar = v.photo
        ? '<img src="' + escapeHtml(resolveAssetUrl(v.photo)) + '" alt="' + escapeHtml(v.author || '') + '" loading="lazy" class="w-10 h-10 rounded-full object-cover border border-[#e2e2e2] flex-shrink-0" />'
        : '<div class="w-10 h-10 rounded-full bg-[#f2f2f2] border border-[#e2e2e2] text-[#111111] font-display text-xs font-medium flex items-center justify-center flex-shrink-0">' + escapeHtml(getInitials(v.author)) + '</div>';

      return (
        '<blockquote class="border-l-2 border-[#1e7a44] pl-5 flex flex-col justify-between">' +
          '<p class="text-sm sm:text-base text-[#111111] leading-relaxed">“' + escapeHtml(v.quote) + '”</p>' +
          '<footer class="mt-5 flex items-center gap-3">' +
            avatar +
            '<div class="min-w-0">' +
              '<p class="text-sm font-medium text-[#111111] truncate">' + escapeHtml(v.author || '') + '</p>' +
              '<p class="text-xs text-[#666666] truncate">' + escapeHtml(v.role || '') + '</p>' +
            '</div>' +
          '</footer>' +
        '</blockquote>'
      );
    }).join('');
  }

  function renderSupporters() {
    var section = document.getElementById('supporters-section');
    var grid = document.getElementById('supporters-grid');
    var sup = state.site && state.site.supporters;
    if (!section || !grid) return;

    if (!sup || sup.showSection === false || !Array.isArray(sup.partners) || !sup.partners.length) {
      section.classList.add('hidden');
      return;
    }

    section.classList.remove('hidden');
    var headingEl = document.getElementById('supporters-heading');
    var introEl = document.getElementById('supporters-intro');
    if (headingEl && sup.heading) headingEl.textContent = sup.heading;
    if (introEl && sup.intro) introEl.textContent = sup.intro;

    grid.innerHTML = sup.partners.map(function (p) {
      var logoHtml = p.logo
        ? '<img src="' + escapeHtml(resolveAssetUrl(p.logo)) + '" alt="' + escapeHtml(p.name) + '" loading="lazy" class="h-10 max-w-[140px] object-contain mb-3 grayscale opacity-85 group-hover:grayscale-0 group-hover:opacity-100 transition-all" />'
        : '';

      var inner =
        logoHtml +
        '<p class="font-display text-sm sm:text-base font-medium text-[#111111]">' + escapeHtml(p.name) + '</p>' +
        (p.type ? '<p class="mt-1 text-xs text-[#666666]">' + escapeHtml(p.type) + '</p>' : '');

      if (p.url && isSafeEmbedUrl(p.url)) {
        return '<a href="' + escapeHtml(p.url) + '" target="_blank" rel="noopener noreferrer" class="group p-6 flex flex-col justify-center hover:bg-[#f7f7f7] transition-colors">' + inner + '</a>';
      }
      return '<div class="group p-6 flex flex-col justify-center">' + inner + '</div>';
    }).join('');
  }

  /* --------------------------------------------------------------------------
     Init
     -------------------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    setupEventListeners();
    setupDonationForm();

    loadData()
      .then(function () {
        // Apply ?area= query parameter on activities.html if present
        if (window.URLSearchParams) {
          var areaParam = new URLSearchParams(window.location.search).get('area');
          if (areaParam && FOCUS_AREAS.indexOf(areaParam) !== -1) {
            state.activeCategory = areaParam;
          }
        }
        renderSiteSettings();
        renderMissionHero();
        renderImpactStats();
        renderRecentActivities();
        renderCategoryFilters();
        renderActivitiesGrid();
        renderWorkFocusStories();
        renderLeadership();
        renderVoices();
        renderSupporters();
        renderInstagramFeed();
        handleDeepLink();
      })
      .catch(function (err) {
        console.error('Error initializing Baggavalli Trust site:', err);
        var target = document.getElementById('recent-activities-grid') || document.getElementById('activities-grid');
        if (target) {
          target.innerHTML =
            '<div class="col-span-full text-center py-10 bg-white rounded-[6px] border border-[#e5e5e5]">' +
              '<p class="text-[#111111] font-medium text-sm">Activities could not be loaded.</p>' +
              '<p class="text-xs text-[#4a4a4a] mt-1">When previewing locally, run <code>python3 -m http.server 8000</code>.</p>' +
            '</div>';
        }
      });
  });
})();
