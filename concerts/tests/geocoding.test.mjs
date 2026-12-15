import test from 'node:test';import assert from 'node:assert/strict';
import {matchAddress} from '../server/geocoding.mjs';
import {enrichVenue,mergeVenueRecords} from '../shared/venue-profiles.js';
test('verified venue locations fill both problem venues, preserving existing pins',()=>{
 for(const name of ['Audio','620 Jones Terrace']) {
  const venue=enrichVenue({name,lat:null,lng:null},'sf');
  assert.ok(Number.isFinite(venue.lat));assert.ok(Number.isFinite(venue.lng));assert.equal(venue.locality,'San Francisco');assert.ok(venue.provenance.coordinates.sources.length);
 }
 const venue=enrichVenue({name:'Audio',lat:37.7,lng:-122.4},'sf');assert.equal(venue.lat,37.7);
 assert.equal(enrichVenue({name:'Audio',locality:'Oakland'},'sf').lat,undefined);
});
test('shared-list null coordinates cannot overwrite known venue coordinates',()=>{
 const venue=mergeVenueRecords({lat:37.7,lng:-122.4,address:'316 11th Street'},{lat:null,lng:null,address:''});
 assert.equal(venue.lat,37.7);assert.equal(venue.address,'316 11th Street');
});
test('address geocoder rejects ambiguous results and mismatched addresses or cities',()=>{
 const venue={address:'620 Jones Street, San Francisco',locality:'San Francisco'};
 const m={matchedAddress:'620 JONES ST, SAN FRANCISCO, CA, 94102',addressComponents:{city:'SAN FRANCISCO'},coordinates:{x:-122.41315,y:37.78704}};
 assert.equal(matchAddress(venue,[m]),m);assert.equal(matchAddress(venue,[m,m]),null);
 assert.equal(matchAddress(venue,[{...m,matchedAddress:'620 HOWARD ST, SAN FRANCISCO'}]),null);
 assert.equal(matchAddress(venue,[{...m,addressComponents:{city:'OAKLAND'}}]),null);
});

test('lookup handles Queens street numbers and a city embedded in the full address',()=>{
 const venue={address:'52-19 Flushing Avenue, Maspeth, NY 11378'};
 const match={matchedAddress:'52-19 FLUSHING AVE, MASPETH, NY, 11378',addressComponents:{city:'MASPETH'},coordinates:{x:-73.914,y:40.715}};
 assert.equal(matchAddress(venue,[match]),match);
});

test('east coast pins fill known aliases but refuse conflicting streets',()=>{
 const knockdown=enrichVenue({name:'Knockdown Center',address:'52-19 Flushing Avenue 1, Queens, NY 11378'},'nyc');
 assert.ok(Number.isFinite(knockdown.lat));
 assert.ok(Number.isFinite(enrichVenue({name:'The Ground at Club Space'},'miami').lat));
 assert.equal(enrichVenue({name:'Domicile',address:'6391 NW 2nd Ave, Miami'},'miami').lat,undefined);
});
