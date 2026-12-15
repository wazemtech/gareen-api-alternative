from __future__ import annotations
import requests

class GareenClient:
    def __init__(self, api_key: str, base_url: str = "http://localhost:3001"):
        self.base_url = base_url.rstrip("/")
        self.headers = {"x-api-key": api_key, "content-type": "application/json"}

    def request(self, method: str, path: str, **kwargs):
        response = requests.request(method, self.base_url + path, headers=self.headers, timeout=30, **kwargs)
        response.raise_for_status()
        return response.json()

    def send_text(self, instance_id: str, to: str, content: str):
        return self.request("POST", f"/api/v1/instances/{instance_id}/messages/text", json={"to": to, "content": content})

    def queue(self, instance_id: str):
        return self.request("GET", f"/api/v1/operations/instances/{instance_id}/queue")

    def calls(self, instance_id: str):
        return self.request("GET", f"/api/v1/operations/instances/{instance_id}/calls")
