import { useEffect, useState } from 'react';
import { type DeploymentConfig, readDeploymentConfig } from '../api/deployment.ts';

type Addresses = Pick<DeploymentConfig, 'evaluatorUrl'>;

/** The deployment's addresses of the other apps, empty until read or when they cannot be. */
export function useDeploymentConfig(): Addresses {
    const [config, setConfig] = useState<Addresses>({});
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
