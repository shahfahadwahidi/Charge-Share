import { useEffect, useState } from 'react';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Charger } from '@/types/database';
import { cn } from '@/lib/utils';

const PESHAWAR_CENTER: L.LatLngExpression = [34.0151, 71.5249];

const chargerIcon = L.divIcon({
  className: 'cs-leaflet-marker',
  html: '<span class="cs-map-marker"><svg viewBox="0 0 36 44" aria-hidden="true"><path d="M18 1.5C8.9 1.5 1.5 8.7 1.5 17.6c0 11.1 16.5 25 16.5 25s16.5-13.9 16.5-25C34.5 8.7 27.1 1.5 18 1.5Z" fill="#1EC896" stroke="#0F1111" stroke-width="2"/><circle cx="18" cy="17.5" r="10.25" fill="#0F1111"/><path d="m19.2 9.8-5.3 8h3.8l-.8 7.4 6.1-9h-3.8z" fill="#2EDBA6"/></svg></span>',
  iconSize: [36, 44],
  iconAnchor: [18, 42],
  popupAnchor: [0, -38],
});

/** Custom cluster icon using the brand teal colour */
const createClusterCustomIcon = (cluster: L.MarkerCluster) => L.divIcon({
  html: `<span class="cs-cluster-icon">${cluster.getChildCount()}</span>`,
  className: 'cs-leaflet-cluster',
  iconSize: L.point(40, 40, true),
});

function TileErrorWatcher({ onError }: { onError: () => void }) {
  useMapEvents({ tileerror: onError });
  return null;
}

function MapSizeObserver() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(container);
    const frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }));

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [map]);

  return null;
}

function MapMessage({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-background/70 p-5 text-center backdrop-blur-[2px]', className)}>
      <div className="max-w-xs rounded-xl border border-border bg-card/95 px-5 py-4 shadow-xl">
        {children}
      </div>
    </div>
  );
}

function hasCoordinates(charger: Charger): boolean {
  return Number.isFinite(charger.latitude)
    && Number.isFinite(charger.longitude)
    && charger.latitude >= -90 && charger.latitude <= 90
    && charger.longitude >= -180 && charger.longitude <= 180;
}

export function ExploreMap({
  chargers,
  loading = false,
  error = false,
  className,
}: {
  chargers: Charger[];
  loading?: boolean;
  error?: boolean;
  className?: string;
}) {
  const [tileError, setTileError] = useState(false);
  const [mapVersion, setMapVersion] = useState(0);
  const mappedChargers = chargers.filter(hasCoordinates);
  const unmappedCount = chargers.length - mappedChargers.length;

  function retryTiles() {
    setTileError(false);
    setMapVersion((version) => version + 1);
  }

  return (
    <section
      className={cn('cs-explore-map relative isolate overflow-hidden rounded-xl border border-border bg-[#1B1E1E]', className)}
      aria-label="Map of neighborhood chargers"
      data-testid="explore-map"
    >
      <MapContainer
        key={mapVersion}
        center={PESHAWAR_CENTER}
        zoom={12}
        scrollWheelZoom
        zoomControl
        className="h-full min-h-[460px] w-full bg-[#0F1111]"
        data-testid="leaflet-map"
      >
        <MapSizeObserver />
        <TileErrorWatcher onError={() => setTileError(true)} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        {!loading && !error && (
          <MarkerClusterGroup
            chunkedLoading
            iconCreateFunction={createClusterCustomIcon}
          >
            {mappedChargers.map((charger) => (
              <Marker
                key={charger.id}
                position={[charger.latitude, charger.longitude]}
                icon={chargerIcon}
                title={charger.name}
                alt={charger.name}
              >
                <Popup className="cs-map-popup">
                  <div className="grid min-w-48 gap-2.5" data-testid={`popup-charger-${charger.id}`}>
                    <div>
                      <h2 className="font-display text-sm font-semibold leading-snug text-foreground">{charger.name}</h2>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{charger.location}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <Badge variant="secondary">{charger.power_kw} kW · {charger.connector_type}</Badge>
                      <Badge variant="secondary" className={charger.availability ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'text-muted-foreground'}>
                        {charger.availability ? 'Available' : 'Unavailable'}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      Rs. {charger.price_per_kwh} / kWh
                      <span className="ml-2 font-sans font-normal text-muted-foreground">
                        {charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed'}
                      </span>
                    </p>
                    <Button asChild size="sm" className="w-full" data-testid={`button-map-details-${charger.id}`}>
                      <Link to={`/chargers/${charger.id}`} data-testid={`link-map-details-${charger.id}`}>View charger details</Link>
                    </Button>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MarkerClusterGroup>
        )}
      </MapContainer>

      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 rounded-full border border-border/80 bg-background/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground shadow-lg backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
        Peshawar · {mappedChargers.length} {mappedChargers.length === 1 ? 'charger' : 'chargers'}
      </div>

      {loading && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">Finding nearby chargers</p>
          <p className="mt-1 text-xs text-muted-foreground">Loading charger locations…</p>
        </MapMessage>
      )}
      {!loading && error && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">Locations unavailable</p>
          <p className="mt-1 text-xs text-muted-foreground">Retry the charger search to reload map markers.</p>
        </MapMessage>
      )}
      {!loading && !error && chargers.length === 0 && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">No chargers in this view</p>
          <p className="mt-1 text-xs text-muted-foreground">Change your search or filters to see map locations.</p>
        </MapMessage>
      )}
      {!loading && !error && chargers.length > 0 && unmappedCount > 0 && (
        <p role="status" className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] rounded-md border border-border bg-background/90 px-3 py-2 text-xs text-muted-foreground shadow-lg">
          {unmappedCount} {unmappedCount === 1 ? 'charger has' : 'chargers have'} no valid map coordinates and {unmappedCount === 1 ? 'is' : 'are'} still available in the list.
        </p>
      )}
      {!loading && !error && tileError && (
        <div role="status" className="absolute bottom-3 right-3 z-[400] flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border border-border bg-background/95 px-3 py-2 text-xs text-muted-foreground shadow-lg">
          <span>Map tiles could not load. Charger listings are still available.</span>
          <Button size="sm" variant="outline" className="h-7 shrink-0 px-2 text-xs" onClick={retryTiles} data-testid="button-retry-map">Retry map</Button>
        </div>
      )}
    </section>
  );
}


const PESHAWAR_CENTER: L.LatLngExpression = [34.0151, 71.5249];

const chargerIcon = L.divIcon({
  className: 'cs-leaflet-marker',
  html: '<span class="cs-map-marker"><svg viewBox="0 0 36 44" aria-hidden="true"><path d="M18 1.5C8.9 1.5 1.5 8.7 1.5 17.6c0 11.1 16.5 25 16.5 25s16.5-13.9 16.5-25C34.5 8.7 27.1 1.5 18 1.5Z" fill="#1EC896" stroke="#0F1111" stroke-width="2"/><circle cx="18" cy="17.5" r="10.25" fill="#0F1111"/><path d="m19.2 9.8-5.3 8h3.8l-.8 7.4 6.1-9h-3.8z" fill="#2EDBA6"/></svg></span>',
  iconSize: [36, 44],
  iconAnchor: [18, 42],
  popupAnchor: [0, -38],
});

function TileErrorWatcher({ onError }: { onError: () => void }) {
  useMapEvents({ tileerror: onError });
  return null;
}

function MapSizeObserver() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(container);
    const frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }));

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [map]);

  return null;
}

function MapMessage({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-background/70 p-5 text-center backdrop-blur-[2px]', className)}>
      <div className="max-w-xs rounded-xl border border-border bg-card/95 px-5 py-4 shadow-xl">
        {children}
      </div>
    </div>
  );
}

function hasCoordinates(charger: Charger): boolean {
  return Number.isFinite(charger.latitude)
    && Number.isFinite(charger.longitude)
    && charger.latitude >= -90 && charger.latitude <= 90
    && charger.longitude >= -180 && charger.longitude <= 180;
}

export function ExploreMap({
  chargers,
  loading = false,
  error = false,
  className,
}: {
  chargers: Charger[];
  loading?: boolean;
  error?: boolean;
  className?: string;
}) {
  const [tileError, setTileError] = useState(false);
  const [mapVersion, setMapVersion] = useState(0);
  const mappedChargers = chargers.filter(hasCoordinates);
  const unmappedCount = chargers.length - mappedChargers.length;

  function retryTiles() {
    setTileError(false);
    setMapVersion((version) => version + 1);
  }

  return (
    <section
      className={cn('cs-explore-map relative isolate overflow-hidden rounded-xl border border-border bg-[#1B1E1E]', className)}
      aria-label="Map of neighborhood chargers"
      data-testid="explore-map"
    >
      <MapContainer
        key={mapVersion}
        center={PESHAWAR_CENTER}
        zoom={12}
        scrollWheelZoom
        zoomControl
        className="h-full min-h-[460px] w-full bg-[#0F1111]"
        data-testid="leaflet-map"
      >
        <MapSizeObserver />
        <TileErrorWatcher onError={() => setTileError(true)} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        {!loading && !error && mappedChargers.map((charger) => (
          <Marker
            key={charger.id}
            position={[charger.latitude, charger.longitude]}
            icon={chargerIcon}
            title={charger.name}
            alt={charger.name}
          >
            <Popup className="cs-map-popup">
              <div className="grid min-w-48 gap-2.5" data-testid={`popup-charger-${charger.id}`}>
                <div>
                  <h2 className="font-display text-sm font-semibold leading-snug text-foreground">{charger.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{charger.location}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="secondary">{charger.power_kw} kW · {charger.connector_type}</Badge>
                  <Badge variant="secondary" className={charger.availability ? 'border border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'text-muted-foreground'}>
                    {charger.availability ? 'Available' : 'Unavailable'}
                  </Badge>
                </div>
                <p className="font-mono text-xs font-semibold text-foreground">
                  Rs. {charger.price_per_kwh} / kWh
                  <span className="ml-2 font-sans font-normal text-muted-foreground">
                    {charger.pricing_mode === 'negotiable' ? 'Negotiable' : 'Fixed'}
                  </span>
                </p>
                <Button asChild size="sm" className="w-full" data-testid={`button-map-details-${charger.id}`}>
                  <Link to={`/chargers/${charger.id}`} data-testid={`link-map-details-${charger.id}`}>View charger details</Link>
                </Button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 rounded-full border border-border/80 bg-background/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground shadow-lg backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
        Peshawar · {mappedChargers.length} {mappedChargers.length === 1 ? 'charger' : 'chargers'}
      </div>

      {loading && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">Finding nearby chargers</p>
          <p className="mt-1 text-xs text-muted-foreground">Loading charger locations…</p>
        </MapMessage>
      )}
      {!loading && error && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">Locations unavailable</p>
          <p className="mt-1 text-xs text-muted-foreground">Retry the charger search to reload map markers.</p>
        </MapMessage>
      )}
      {!loading && !error && chargers.length === 0 && (
        <MapMessage>
          <p className="font-display text-sm font-semibold text-foreground">No chargers in this view</p>
          <p className="mt-1 text-xs text-muted-foreground">Change your search or filters to see map locations.</p>
        </MapMessage>
      )}
      {!loading && !error && chargers.length > 0 && unmappedCount > 0 && (
        <p role="status" className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] rounded-md border border-border bg-background/90 px-3 py-2 text-xs text-muted-foreground shadow-lg">
          {unmappedCount} {unmappedCount === 1 ? 'charger has' : 'chargers have'} no valid map coordinates and {unmappedCount === 1 ? 'is' : 'are'} still available in the list.
        </p>
      )}
      {!loading && !error && tileError && (
        <div role="status" className="absolute bottom-3 right-3 z-[400] flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border border-border bg-background/95 px-3 py-2 text-xs text-muted-foreground shadow-lg">
          <span>Map tiles could not load. Charger listings are still available.</span>
          <Button size="sm" variant="outline" className="h-7 shrink-0 px-2 text-xs" onClick={retryTiles} data-testid="button-retry-map">Retry map</Button>
        </div>
      )}
    </section>
  );
}
