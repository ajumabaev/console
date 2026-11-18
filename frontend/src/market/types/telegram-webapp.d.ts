declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        // Absent on clients older than Bot API 6.1.
        BackButton?: {
          show(): void;
          hide(): void;
          onClick(callback: () => void): void;
          offClick(callback: () => void): void;
        };
        /** Bot API 8.0+ device location for Mini Apps. */
        LocationManager?: {
          isInited: boolean;
          isLocationAvailable: boolean;
          isAccessRequested: boolean;
          isAccessGranted: boolean;
          init(callback?: () => void): void;
          getLocation(
            callback: (
              location: {
                latitude: number;
                longitude: number;
                altitude?: number | null;
                course?: number | null;
                speed?: number | null;
                horizontal_accuracy?: number | null;
                vertical_accuracy?: number | null;
                course_accuracy?: number | null;
                speed_accuracy?: number | null;
              } | null,
            ) => void,
          ): void;
          openSettings(): void;
        };
        version?: string;
        isVersionAtLeast?(version: string): boolean;
        ready?(): void;
        expand?(): void;
        isExpanded?: boolean;
        viewportHeight?: number;
        viewportStableHeight?: number;
        requestFullscreen?(): void;
        exitFullscreen?(): void;
        isFullscreen?: boolean;
        setHeaderColor?(color: string): void;
        setBackgroundColor?(color: string): void;
        setBottomBarColor?(color: string): void;
        disableVerticalSwipes?(): void;
        enableVerticalSwipes?(): void;
        safeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
        contentSafeAreaInset?: { top?: number; bottom?: number; left?: number; right?: number };
        onEvent?(eventType: string, callback: (...args: unknown[]) => void): void;
        offEvent?(eventType: string, callback: (...args: unknown[]) => void): void;
        initData?: string;
        initDataUnsafe?: {
          user?: {
            id?: number;
            username?: string;
            first_name?: string;
            last_name?: string;
            photo_url?: string;
            language_code?: string;
          };
          start_param?: string;
        };
        openTelegramLink?(url: string): void;
        openLink?(url: string, options?: { try_instant_view?: boolean }): void;
        close?(): void;
        /** Bot API 8.0+ — device geolocation for Mini Apps. */
        LocationManager?: {
          isInited: boolean;
          isLocationAvailable: boolean;
          isAccessRequested: boolean;
          isAccessGranted: boolean;
          init(callback?: () => void): void;
          getLocation(
            callback: (
              location: {
                latitude: number;
                longitude: number;
                altitude?: number | null;
                course?: number | null;
                speed?: number | null;
                horizontal_accuracy?: number | null;
                vertical_accuracy?: number | null;
                course_accuracy?: number | null;
                speed_accuracy?: number | null;
              } | null,
            ) => void,
          ): void;
          openSettings(): void;
        };
      };
    };
  }
}

export {};
