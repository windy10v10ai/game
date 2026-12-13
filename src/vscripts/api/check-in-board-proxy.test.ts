import { ApiClient } from './api-client';
import { ApiHtmlProxy } from './api-html-proxy';
import { CheckInBoardProxy } from './check-in-board-proxy';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

global.print = jest.fn();

describe('CheckInBoardProxy', () => {
  let send: jest.SpyInstance;
  let handler: (...args: any[]) => void;

  beforeEach(() => {
    jest.spyOn(ApiClient, 'RegisterProxyHandler').mockImplementation((_, h) => {
      handler = h as any;
    });
    send = jest.spyOn(ApiHtmlProxy, 'Send').mockImplementation(() => undefined);
    CheckInBoardProxy.Register();
  });

  afterEach(() => jest.restoreAllMocks());

  it('moves steamId into the query of the post route with no body', () => {
    handler('direct', { method: 'POST', path: '' }, { steamId: '123' }, jest.fn());
    expect(send.mock.calls[0][1]).toBe('/proxy/player-check-in-board-post');
    expect(send.mock.calls[0][2]).toEqual({ steamId: '123' });
  });

  it('passes data through and turns check_in_done into a non-retryable 409', () => {
    const callback = jest.fn();
    handler('direct', { method: 'POST', path: '' }, { steamId: '123' }, callback);
    const [, , , onSuccess, onFailure] = send.mock.calls[0];

    onSuccess('[{"id":"123"}]');
    onFailure('check_in_done');
    onFailure('timeout');

    expect(callback.mock.calls[0][0]).toEqual({ StatusCode: 200, Body: '[{"id":"123"}]' });
    expect(callback.mock.calls[1][0].StatusCode).toBe(409);
    expect(callback.mock.calls[2][0].StatusCode).toBe(0);
  });
});
