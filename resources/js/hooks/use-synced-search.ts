import { router } from '@inertiajs/react';
import { type RefObject, useCallback, useEffect, useRef } from 'react';

export function useSyncedSearch(
    setSearch: (value: string) => void,
    searchTimeoutRef: RefObject<ReturnType<typeof setTimeout> | null>,
) {
    const internalVisitsRef = useRef(0);

    const markSearchVisitStart = useCallback(() => {
        internalVisitsRef.current += 1;
    }, []);

    const markSearchVisitFinish = useCallback(() => {
        internalVisitsRef.current = Math.max(0, internalVisitsRef.current - 1);
    }, []);

    useEffect(() => {
        const removeListener = router.on('navigate', (event) => {
            if (internalVisitsRef.current > 0) {
                return;
            }

            const props = (
                event.detail as {
                    page?: { props?: { filters?: { search?: string } } };
                }
            )?.page?.props;

            if (props && 'filters' in props) {
                if (searchTimeoutRef.current !== null) {
                    clearTimeout(searchTimeoutRef.current);
                }
                setSearch(props.filters?.search ?? '');
            }
        });

        return () => {
            removeListener();
        };
    }, [setSearch, searchTimeoutRef]);

    return {
        markSearchVisitStart,
        markSearchVisitFinish,
    };
}
