import { useEffect, useState } from 'react';
import { type DeploymentConfig, readDeploymentConfig } from '../api/deployment.ts';

/** The deployment's addresses, empty until read or when they cannot be. */
export function useDeploymentConfig(): DeploymentConfig {
    const [config, setConfig] = useState<DeploymentConfig>({});
    useEffect(() => {
        let cancelled = false;
        void readDeploymentConfig().then(
            read => !cancelled && setConfig(read),
            () => undefined
        );
        return () => {
            cancelled = true;
        };
    }, []);
    return config;
}
