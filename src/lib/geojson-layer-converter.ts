import * as maplibregl from 'maplibre-gl';
import type * as maplibreglstyle from '@maplibre/maplibre-gl-style-spec';
import { GSIMAP_STYLE_OVERRIDE } from '#lib/gsivectorexperimentalstyle';
import type { Layer, LayerFormat } from '#lib/layer-config';
import { addVectorTextScheme, getGpxTrackPoints, type TrackPoint } from '#lib/vector-text-format';

function getPaintForPolygonFill(
	layer: Layer
): Required<maplibreglstyle.FillLayerSpecification>['paint'] {
	if (typeof layer.styleurl === 'string') {
		return GSIMAP_STYLE_OVERRIDE[layer.styleurl]?.fill || getDefaultPaintForPolygonFill(false);
	}
	return GSIMAP_STYLE_OVERRIDE[layer.url]?.fill || getDefaultPaintForPolygonFill(false);
}
function getDefaultPaintForPolygonFill(
	forceValue: boolean = false,
	fillOpacity: number = 0.5,
	fillColor: string = '#0000ff',
	fillOutlineColor: string = 'rgba(0,0,0,0)'
): Required<maplibreglstyle.FillLayerSpecification>['paint'] {
	return {
		'fill-antialias': true,
		'fill-opacity': forceValue
			? fillOpacity
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_fillOpacity'],
					['get', '_fillOpacity'],
					['has', '_opacity'],
					['get', '_opacity'],
					// mapbox/simplestyle-spec
					['has', 'fill-opacity'],
					['get', 'fill-opacity'],
					// Default
					fillOpacity
				],
		'fill-color': forceValue
			? fillColor
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_fillColor'],
					['get', '_fillColor'],
					['has', '_color'],
					['get', '_color'],
					// mapbox/simplestyle-spec
					['has', 'fill'],
					['get', 'fill'],
					// Default
					fillColor
				],
		'fill-outline-color': forceValue
			? fillOutlineColor
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_color'],
					['get', '_color'],
					// mapbox/simplestyle-spec
					['has', 'stroke'],
					['get', 'stroke'],
					// Default
					fillOutlineColor
				]
	};
}

function getPaintForLineLine(
	layer: Layer
): Required<maplibreglstyle.LineLayerSpecification>['paint'] {
	if (typeof layer.styleurl === 'string') {
		return GSIMAP_STYLE_OVERRIDE[layer.styleurl]?.line || getDefaultPaintForLineLine(false);
	}
	return GSIMAP_STYLE_OVERRIDE[layer.url]?.line || getDefaultPaintForLineLine(false);
}
function getDefaultPaintForLineLine(
	forceValue: boolean = false,
	lineWidth: number = 3,
	lineOpacity: number = 0.5,
	lineColor: string = '#ff00ff'
): Required<maplibreglstyle.LineLayerSpecification>['paint'] {
	return {
		'line-width': forceValue
			? lineWidth
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_weight'],
					['get', '_weight'],
					// mapbox/simplestyle-spec
					['has', 'stroke-width'],
					['get', 'stroke-width'],
					// Default
					lineWidth
				],
		'line-opacity': forceValue
			? lineOpacity
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_opacity'],
					['get', '_opacity'],
					// mapbox/simplestyle-spec
					['has', 'stroke-opacity'],
					['get', 'stroke-opacity'],
					// Default
					lineOpacity
				],
		'line-color': forceValue
			? lineColor
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_color'],
					['get', '_color'],
					// mapbox/simplestyle-spec
					['has', 'stroke'],
					['get', 'stroke'],
					// Default
					lineColor
				]
	};
}

function getPaintForPointCircle(
	layer: Layer
): Required<maplibreglstyle.CircleLayerSpecification>['paint'] {
	if (typeof layer.styleurl === 'string') {
		return GSIMAP_STYLE_OVERRIDE[layer.styleurl]?.circle || getDefaultPaintForPointCircle(false);
	}
	return GSIMAP_STYLE_OVERRIDE[layer.url]?.circle || getDefaultPaintForPointCircle(false);
}
function getDefaultPaintForPointCircle(
	forceValue: boolean = false,
	circleRadius: number = 8,
	circleColor: string = '#ff0000',
	circleOpacity: number = 0.5
): Required<maplibreglstyle.CircleLayerSpecification>['paint'] {
	return {
		'circle-radius': forceValue
			? circleRadius
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_radius'],
					['get', '_radius'],
					// mapbox/simplestyle-spec
					['has', 'marker-size'],
					['match', ['get', 'marker-size'], 'small', 5, 'medium', 8, 'large', 10, circleRadius],
					// Default
					circleRadius
				],
		'circle-color': forceValue
			? circleColor
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_fillColor'],
					['get', '_fillColor'],
					['has', '_color'],
					['get', '_color'],
					// mapbox/simplestyle-spec
					['has', 'marker-color'],
					['get', 'marker-color'],
					['has', 'fill'],
					['get', 'fill'],
					// Default
					circleColor
				],
		'circle-opacity': forceValue
			? circleOpacity
			: [
					'case',
					// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
					['has', '_fillOpacity'],
					['get', '_fillOpacity'],
					['has', '_opacity'],
					['get', '_opacity'],
					// mapbox/simplestyle-spec
					['has', 'fill-opacity'],
					['get', 'fill-opacity'],
					// Default
					circleOpacity
				],
		'circle-stroke-width': [
			'case',
			// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
			['has', '_weight'],
			['get', '_weight'],
			// mapbox/simplestyle-spec
			['has', 'stroke-width'],
			['get', 'stroke-width'],
			// Default
			3
		],
		'circle-stroke-color': [
			'case',
			// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
			['has', '_color'],
			['get', '_color'],
			// mapbox/simplestyle-spec
			['has', 'stroke'],
			['get', 'stroke'],
			// Default
			'rgba(0,0,0,0)'
		],
		'circle-stroke-opacity': [
			'case',
			// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
			['has', '_opacity'],
			['get', '_opacity'],
			// mapbox/simplestyle-spec
			['has', 'stroke-opacity'],
			['get', 'stroke-opacity'],
			// Default
			0
		]
	};
}

function getLayerParamsForIconImageSymbol(layer: Layer): {
	layout: Required<maplibreglstyle.SymbolLayerSpecification>['layout'];
	paint: Required<maplibreglstyle.SymbolLayerSpecification>['paint'];
	filter: maplibreglstyle.FilterSpecification;
} {
	if (typeof layer.styleurl === 'string') {
		return (
			GSIMAP_STYLE_OVERRIDE[layer.styleurl]?.layoutAndPaintForIconImageSymbol ||
			getDefaultLayerParamsForPointSymbolIconImage()
		);
	}
	return (
		GSIMAP_STYLE_OVERRIDE[layer.url]?.layoutAndPaintForIconImageSymbol ||
		getDefaultLayerParamsForPointSymbolIconImage()
	);
}
function getDefaultLayerParamsForPointSymbolIconImage(): {
	layout: Required<maplibreglstyle.SymbolLayerSpecification>['layout'];
	paint: Required<maplibreglstyle.SymbolLayerSpecification>['paint'];
	filter: maplibreglstyle.FilterSpecification;
} {
	return {
		layout: {
			'icon-image': [
				'case',
				// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
				['has', '_iconUrl'],
				['get', '_iconUrl'],
				// Default
				''
			]
		},
		paint: {
			'icon-opacity': [
				'case',
				// 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
				['has', '_opacity'],
				['get', '_opacity'],
				// Default
				1
			]
		},
		filter: [
			'all',
			['==', '$type', 'Point'],
			// 国土地理院スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec)
			['has', '_iconUrl']
		]
	};
}

function findNearestTrackPoint(
	trackPoints: TrackPoint[],
	lng: number,
	lat: number
): { point: TrackPoint; index: number } {
	// Scale longitude by cos(latitude) so distances are not biased at high latitudes.
	const cosLat = Math.cos((lat * Math.PI) / 180);
	let nearestIndex = 0;
	let nearestDistance = Infinity;
	for (let i = 0; i < trackPoints.length; i++) {
		const point = trackPoints[i];
		const dLat = point.lat - lat;
		const dLon = (point.lon - lng) * cosLat;
		const distance = dLon * dLon + dLat * dLat;
		if (distance < nearestDistance) {
			nearestDistance = distance;
			nearestIndex = i;
		}
	}
	return { point: trackPoints[nearestIndex], index: nearestIndex };
}

function createFeaturePropertyCell(propName: string, value: unknown): HTMLTableCellElement {
	const text = value === null || value === undefined ? '' : String(value);
	const td = document.createElement('td');

	/*
	 * 地理院 スタイルつき GeoJSON 規約 (gsi-cyberjapan/geojson-with-style-spec) の _html は
	 * Leaflet DivIcon の html と同様に HTML 文字列として扱うため、安全にパースしてマウントする。
	 */
	if (propName === '_html' && value !== '') {
		try {
			if (typeof value !== 'string') {
				throw new Error(`_html value must be string but was "${value}"`);
			}
			if (typeof Document.parseHTML === 'function') {
				const parsed = Document.parseHTML(text);
				td.append(...parsed.body.childNodes);
			} else {
				// insecure
				td.insertAdjacentHTML('beforeend', text);
			}
		} catch (err) {
			console.error('Failed to mount _html content:', err);
			td.textContent = text;
		}
	} else {
		const span = document.createElement('span');
		span.textContent = text;
		if (typeof value === 'object') {
			span.title = JSON.stringify(value);
		}
		td.appendChild(span);
	}
	return td;
}

export const GeoJsonLayerConverter = {
	addToMap(layerFormat: LayerFormat, layer: Layer, map: maplibregl.Map) {
		const id = layer.id;
		let vectorSource: maplibregl.VectorSourceSpecification;
		const source = `source-${id}-geojson`;
		let sourceLayer: string | undefined = undefined;
		let gpxTrackPointsUrl: string | undefined = undefined;
		if ((layerFormat as { tile: 'geojson' }).tile === 'geojson') {
			vectorSource = {
				type: 'vector',
				tiles: [
					'geojson-tile://' +
						(layer.maxNativeZoom !== undefined ? `maxNativeZoom=${layer.maxNativeZoom};` : '') +
						layer.url
				],
				scheme: layer.scheme ?? 'xyz',
				attribution: layer.attribution
			};
			if (layer.maxZoom) {
				vectorSource.maxzoom = layer.maxZoom;
			}
			if (layer.minZoom) {
				vectorSource.minzoom = layer.minZoom;
			}
			map.addSource(source, vectorSource);
			sourceLayer = 'v'; // 変換時、source-layer 名は "v" としている
		} else if ((layerFormat as { single: 'geojson' }).single === 'geojson') {
			const data = addVectorTextScheme(layer.url);
			if (data.startsWith('gpx://')) {
				// Track points are parsed and cached by the GPX protocol handler while
				// loading the source, so the click handler can look them up synchronously.
				gpxTrackPointsUrl = data;
			}
			map.addSource(source, {
				type: 'geojson',
				data,
				attribution: layer.attribution ?? ''
			});
		}

		const iconImageSymbolParam = getLayerParamsForIconImageSymbol(layer);
		const addLayerObjects: Extract<maplibregl.LayerSpecification, { source: string }>[] = [
			{
				id: `layer-${id}-geojson-fill`,
				type: 'fill',
				source,
				paint: getPaintForPolygonFill(layer),
				filter: ['==', '$type', 'Polygon']
			},
			{
				id: `layer-${id}-geojson-line`,
				type: 'line',
				source,
				paint: getPaintForLineLine(layer),
				filter: ['==', '$type', 'LineString']
			},
			{
				id: `layer-${id}-geojson-circle`,
				type: 'circle',
				source,
				paint: getPaintForPointCircle(layer),
				filter: ['==', '$type', 'Point']
			},
			{
				id: `layer-${id}-geojson-symbol-icon-image`,
				type: 'symbol',
				source,
				paint: iconImageSymbolParam.paint,
				layout: iconImageSymbolParam.layout,
				filter: iconImageSymbolParam.filter
			}
		];

		for (const l of addLayerObjects) {
			if (sourceLayer && !('source-layer' in l)) {
				l['source-layer'] = sourceLayer;
			}
			map.addLayer(l);
			map.on('click', l.id, (e) => {
				if (e.features && e.features.length > 0) {
					// For GPX track features, show the nearest trkpt's attributes instead of
					// raw LineString feature properties (which contain internal metadata like
					// _gpxType and verbose coordinateProperties). Waypoints/routes keep the
					// generic property table.
					let nearestTrackPoint: { point: TrackPoint; index: number } | null = null;
					const isTrackClick =
						gpxTrackPointsUrl !== undefined &&
						e.features.some((f) => f.properties?._gpxType === 'trk');
					if (isTrackClick) {
						const trackPoints = getGpxTrackPoints(gpxTrackPointsUrl);
						if (trackPoints && trackPoints.length > 0) {
							nearestTrackPoint = findNearestTrackPoint(trackPoints, e.lngLat.lng, e.lngLat.lat);
						}
					}

					const table = document.createElement('table');
					table.setAttribute('border', '1');
					table.style.borderCollapse = 'collapse';

					const tbody = document.createElement('tbody');
					if (nearestTrackPoint) {
						const tr0 = document.createElement('tr');
						const td0 = document.createElement('td');
						td0.colSpan = 2;
						td0.textContent = `最近傍のトラックポイント (#${nearestTrackPoint.index + 1})`;
						tr0.appendChild(td0);
						tbody.appendChild(tr0);
						for (const key of Object.keys(nearestTrackPoint.point)) {
							const tr = document.createElement('tr');
							const tdKey = document.createElement('td');
							tdKey.textContent = key;
							const tdVal = document.createElement('td');
							tdVal.textContent = String(nearestTrackPoint.point[key]);
							tr.appendChild(tdKey);
							tr.appendChild(tdVal);
							tbody.appendChild(tr);
						}
					} else {
						const columnSet = new Set<string>();
						e.features.forEach((f) => {
							Object.keys(f.properties).forEach((k) => columnSet.add(k));
						});
						const rows = Array.from(columnSet); // 属性名の配列

						const thead = document.createElement('thead');
						const theadRow = document.createElement('tr');
						const propHeader = document.createElement('th');
						propHeader.textContent = 'prop';
						theadRow.appendChild(propHeader);
						for (let idx = 0; idx < e.features.length; idx++) {
							const th = document.createElement('th');
							th.textContent = `#${idx + 1}`;
							theadRow.appendChild(th);
						}
						thead.appendChild(theadRow);
						table.appendChild(thead);

						for (const row of rows) {
							const tr = document.createElement('tr');
							const propNameCell = document.createElement('td');
							propNameCell.textContent = row;
							tr.appendChild(propNameCell);
							for (const feature of e.features) {
								tr.appendChild(createFeaturePropertyCell(row, feature.properties[row]));
							}
							tbody.appendChild(tr);
						}
					}
					table.appendChild(tbody);

					new maplibregl.Popup().setLngLat(e.lngLat).setDOMContent(table).addTo(map);
				}
			});
			map.on('mouseenter', l.id, (_e) => {
				map.getCanvas().style.cursor = 'pointer';
			});
			map.on('mouseleave', l.id, (_e) => {
				map.getCanvas().style.cursor = '';
			});
		}
	},

	removeFromMap(layer: Layer, map: maplibregl.Map) {
		const id = layer.id;

		map.removeLayer(`layer-${id}-geojson-fill`);
		map.removeLayer(`layer-${id}-geojson-line`);
		map.removeLayer(`layer-${id}-geojson-circle`);
		map.removeLayer(`layer-${id}-geojson-symbol-icon-image`);
		map.removeSource(`source-${id}-geojson`);
	},

	updateOpacity(layer: Layer, map: maplibregl.Map, opacity?: number) {
		const id = layer.id;
		const defaultPaint = {
			fill: getDefaultPaintForPolygonFill(false),
			line: getDefaultPaintForLineLine(false),
			circle: getDefaultPaintForPointCircle(false),
			symbol: getDefaultLayerParamsForPointSymbolIconImage().paint
		};

		if (opacity !== undefined) {
			const value = opacity / 255.0;
			map.setPaintProperty(`layer-${id}-geojson-fill`, 'fill-opacity', value);
			map.setPaintProperty(`layer-${id}-geojson-line`, 'line-opacity', value);
			map.setPaintProperty(`layer-${id}-geojson-circle`, 'circle-opacity', value);
			map.setPaintProperty(`layer-${id}-geojson-symbol-icon-image`, 'icon-opacity', value);
		} else {
			map.setPaintProperty(
				`layer-${id}-geojson-fill`,
				'fill-opacity',
				defaultPaint.fill['fill-opacity']
			);
			map.setPaintProperty(
				`layer-${id}-geojson-line`,
				'line-opacity',
				defaultPaint.line['line-opacity']
			);
			map.setPaintProperty(
				`layer-${id}-geojson-circle`,
				'circle-opacity',
				defaultPaint.circle['circle-opacity']
			);
			map.setPaintProperty(
				`layer-${id}-geojson-symbol-icon-image`,
				'icon-opacity',
				defaultPaint.symbol['icon-opacity']
			);
		}
	},

	updateColor(layer: Layer, map: maplibregl.Map, color?: string) {
		const id = layer.id;
		const defaultPaint = {
			fill: getDefaultPaintForPolygonFill(false),
			line: getDefaultPaintForLineLine(false),
			circle: getDefaultPaintForPointCircle(false)
		};

		if (color !== undefined) {
			map.setPaintProperty(`layer-${id}-geojson-fill`, 'fill-color', color);
			map.setPaintProperty(`layer-${id}-geojson-line`, 'line-color', color);
			map.setPaintProperty(`layer-${id}-geojson-circle`, 'circle-color', color);
		} else {
			map.setPaintProperty(
				`layer-${id}-geojson-fill`,
				'fill-color',
				defaultPaint.fill['fill-color']
			);
			map.setPaintProperty(
				`layer-${id}-geojson-line`,
				'line-color',
				defaultPaint.line['line-color']
			);
			map.setPaintProperty(
				`layer-${id}-geojson-circle`,
				'circle-color',
				defaultPaint.circle['circle-color']
			);
		}
	}
};
