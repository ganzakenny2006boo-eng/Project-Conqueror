import type { AppointmentStatus } from '../types/database';

export interface TranslationDictionary {
  meta: {
    brandName: string;
    slogan: string;
    country: string;
    languageName: string;
  };
  nav: {
    home: string;
    providers: string;
    services: string;
    applyProvider: string;
    signIn: string;
    dashboard: string;
    providerPortal: string;
    adminPortal: string;
    signOut: string;
    menu: string;
    closeMenu: string;
    themeLight: string;
    themeDark: string;
    languageLabel: string;
  };
  common: {
    loading: string;
    retry: string;
    cancel: string;
    save: string;
    submit: string;
    search: string;
    filterAll: string;
    clearFilters: string;
    backHome: string;
    unavailableFeature: string;
    liveDisabledNotice: string;
    permissionDeniedError: string;
    requestFailedError: string;
    noData: string;
    errorPrefix: string;
    successSaved: string;
    requiredField: string;
    dateUnknown: string;
    rwfDefault: string;
    verifiedLabel: string;
    activeLabel: string;
    inactiveLabel: string;
    unverifiedLabel: string;
    supportProviderFallback: string;
  };
  home: {
    kicker: string;
    heroTitle: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    heroImageAlt: string;
    disclaimerBanner: string;
    howItWorksTitle: string;
    howItWorksIntro: string;
    steps: {
      title: string;
      description: string;
    }[];
    citizenSectionTitle: string;
    citizenSectionBody: string;
    citizenSectionAction: string;
    providerSectionTitle: string;
    providerSectionBody: string;
    providerSectionAction: string;
    communityImageAlt: string;
    privacySectionTitle: string;
    privacySectionBody: string;
    privacyPoints: string[];
    privacyImageAlt: string;
    contactTitle: string;
    contactBody: string;
    contactNote: string;
    footer: {
      missionNote: string;
      platformCol: string;
      legalCol: string;
      privacy: string;
      terms: string;
      accessibility: string;
      copyright: string;
    };
  };
  providersPage: {
    title: string;
    subtitle: string;
    unifiedCategoryNotice: string;
    searchPlaceholder: string;
    typeFilterLabel: string;
    emptyTitle: string;
    emptyBody: string;
    emptyActionServices: string;
    emptyActionApply: string;
    contactEmail: string;
    contactPhone: string;
    website: string;
    address: string;
    viewServices: string;
    requestSupport: string;
  };
  servicesPage: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    categoryFilterLabel: string;
    locationFilterLabel: string;
    emptyTitle: string;
    emptyBody: string;
    emptyActionProviders: string;
    providerLabel: string;
    locationLabel: string;
    categoryLabel: string;
    noFeesNotice: string;
    requestThisService: string;
  };
  auth: {
    title: string;
    subtitle: string;
    tabLogin: string;
    tabRegister: string;
    tabRecovery: string;
    emailLabel: string;
    passwordLabel: string;
    currentPasswordLabel: string;
    confirmPasswordLabel: string;
    fullNameLabel: string;
    preferredLanguageLabel: string;
    districtLabel: string;
    otpLabel: string;
    signInButton: string;
    forgotPasswordLink: string;
    googleButton: string;
    sendOtpButton: string;
    verifyOtpButton: string;
    completeRegistrationButton: string;
    sendRecoveryOtpButton: string;
    verifyRecoveryOtpButton: string;
    updatePasswordButton: string;
    returnToLogin: string;
    incompleteSessionWarning: string;
    recoverySessionWarning: string;
    googleSecurityNote: string;
    livePausedAuthNotice: string;
    adminPasswordSetupNotice: string;
    adminPasswordMin: string;
    adminPasswordSetupSuccess: string;
    validation: {
      invalidEmail: string;
      passwordMin: string;
      passwordMismatch: string;
      fullNameRequired: string;
      otpRequired: string;
    };
    errors: {
      invalidCredentials: string;
      emailNotConfirmed: string;
      rateLimit: string;
      invalidCode: string;
      genericAuthError: string;
    };
    stepLabels: {
      step1: string;
      step2: string;
      step3: string;
    };
    entryPointsTitle: string;
    entryPoints: {
      citizen: { label: string; description: string };
      provider: { label: string; description: string };
      admin: { label: string; description: string };
    };
    registrationBlockedTitle: string;
    registrationBlockedBody: string;
    roleConflictCitizenGuard: string;
    roleCheckFailedError: string;
  };
  applyProvider: {
    title: string;
    subtitle: string;
    eligibleTypesTitle: string;
    eligibleTypes: string[];
    unifiedPortalNote: string;
    backendNoticeTitle: string;
    backendNoticeBody: string;
    readinessTitle: string;
    fields: {
      organizationName: string;
      providerType: string;
      contactEmail: string;
      phone: string;
      address: string;
      description: string;
    };
    placeholders: {
      organizationName: string;
      providerType: string;
      contactEmail: string;
      phone: string;
      address: string;
      description: string;
    };
    submitDisabledLabel: string;
  };
  citizenDashboard: {
    title: string;
    welcomePrefix: string;
    nav: {
      overview: string;
      findSupport: string;
      requests: string;
      referrals: string;
      appointments: string;
      notifications: string;
      tracking: string;
      profile: string;
    };
    overview: {
      requestsCount: string;
      referralsCount: string;
      appointmentsCount: string;
      unreadNotifications: string;
      quickFindTitle: string;
      quickFindBody: string;
      recentNotificationsTitle: string;
    };
    requests: {
      title: string;
      newRequestTitle: string;
      serviceSelectLabel: string;
      serviceOptionalOption: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      preferredDateLabel: string;
      preferredTimeLabel: string;
      consultationModeLabel: string;
      noPreferenceOption: string;
      inPersonOption: string;
      onlineOption: string;
      eitherOption: string;
      preferredLocationLabel: string;
      preferredLocationPlaceholder: string;
      affordabilityNoteLabel: string;
      affordabilityNotePlaceholder: string;
      submitButton: string;
      referenceLabel: string;
      statusLabel: string;
      createdLabel: string;
      emptyTitle: string;
      emptyBody: string;
      createdSuccess: string;
    };
    referrals: {
      title: string;
      subtitle: string;
      providerLabel: string;
      consentPrompt: string;
      consentDetails: string;
      grantConsentButton: string;
      declineConsentButton: string;
      consentGivenLabel: string;
      consentWithdrawnLabel: string;
      consentedAtLabel: string;
      withdrawnAtLabel: string;
      withdrawButton: string;
      withdrawPermissionNotice: string;
      emptyTitle: string;
      emptyBody: string;
    };
    appointments: {
      title: string;
      workflowTitle: string;
      workflowSteps: string[];
      backendPermissionNotice: string;
      ticketCodeLabel: string;
      statusLabel: string;
      proposedAtLabel: string;
      confirmedAtLabel: string;
      locationLabel: string;
      priceLabel: string;
      priceDecisionLabel: string;
      acceptPriceButton: string;
      declinePriceButton: string;
      emptyTitle: string;
      emptyBody: string;
    };
    notifications: {
      title: string;
      emptyTitle: string;
      emptyBody: string;
      channelLabel: string;
      inAppChannel: string;
      accountChannel: string;
      readLabel: string;
      unreadLabel: string;
    };
    tracking: {
      title: string;
      subtitle: string;
      securityNotice: string;
      filterPlaceholder: string;
      requestHistoryTitle: string;
      appointmentHistoryTitle: string;
      emptyTitle: string;
    };
    profile: {
      title: string;
      subtitle: string;
      fullNameLabel: string;
      preferredLanguageLabel: string;
      districtLabel: string;
      saveButton: string;
      savedMessage: string;
    };
  };
  providerPortal: {
    title: string;
    subtitle: string;
    unifiedNotice: string;
    roleLabel: string;
    roles: {
      organization_admin: string;
      doctor: string;
      staff: string;
    };
    nav: {
      overview: string;
      referrals: string;
      appointments: string;
      notifications: string;
      services: string;
      staff: string;
      profile: string;
    };
    accessDeniedTitle: string;
    accessDeniedBody: string;
    limitedRoleNotice: string;
    limitedRoleReadOnlyNotice: string;
    appointmentsPermissionNotice: string;
    staffAdminOnlyNotice: string;
    staffInviteNotice: string;
    overviewNoticeTitle: string;
    respondForm: {
      responseLabel: string;
      notesLabel: string;
      submitResponse: string;
    };
    scheduleForm: {
      notice: string;
      dateLabel: string;
      locationLabel: string;
      submitButton: string;
    };
    emptyReferrals: string;
    emptyNotifications: string;
    emptyServices: string;
  };
  adminPortal: {
    title: string;
    subtitle: string;
    failClosedTitle: string;
    failClosedBody: string;
    roleLabel: string;
    roles: {
      super_admin: string;
      coordinator: string;
      support_officer: string;
      auditor: string;
    };
    nav: {
      overview: string;
      providers: string;
      services: string;
      requests: string;
      appointments: string;
      audit: string;
    };
    readOnlyAuditorNotice: string;
    superAdminOnlyNotice: string;
    appointmentsBlockedNotice: string;
    sendToOrgButton: string;
    requestActions: {
      providerLabel: string;
      selectProviderPlaceholder: string;
      createReferralButton: string;
      ticketCreated: string;
      noVerifiedProvidersNotice: string;
    };
    appointmentActions: {
      proposePriceLabel: string;
      currencyLabel: string;
      submitPrice: string;
      confirmDateLabel: string;
      confirmLocationLabel: string;
      submitConfirm: string;
    };
    auditUnavailableBody: string;
  };
  statuses: {
    appointment: Record<AppointmentStatus, string>;
    priceDecision: {
      Pending: string;
      Accepted: string;
      Declined: string;
    };
    organizationResponse: {
      Pending: string;
      Approved: string;
      Rejected: string;
      'Reschedule requested': string;
    };
  };
  legal: {
    privacyTitle: string;
    privacyBody: string[];
    termsTitle: string;
    termsBody: string[];
    accessibilityTitle: string;
    accessibilityBody: string[];
  };
}
