import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { IsmData, Manifest } from '@starlight/schema';
import { dataProvider } from '../data/provider';
import { ambientAudio } from '../audio/ambientAudio';
import { IsmHeroShell } from '../components/IsmHeroShell';

interface SkyHeroPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function SkyHeroPage({ manifest, onOpenSearch }: SkyHeroPageProps) {
  const { ismId = 'existentialism' } = useParams();
  const [ism, setIsm] = useState<IsmData | null>(null);

  useEffect(() => {
    let cancelled = false;
    setIsm(null);
    void dataProvider.getIsm(ismId).then((data) => {
      if (!cancelled) {
        setIsm(data);
        ambientAudio.setContext('sky');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ismId]);

  return <IsmHeroShell world="sky" ism={ism} manifest={manifest} onOpenSearch={onOpenSearch} />;
}
