use nostr::{EventBuilder, Kind, Tag};
use reqwest::Method;
use serde::Deserialize;
use tauri::State;

use crate::{
    app_state::AppState,
    relay::{build_authed_request, send_json_request, submit_event},
};

#[derive(Deserialize, serde::Serialize)]
pub struct RelayMemberInfo {
    pub pubkey: String,
    pub role: String,
    pub added_by: Option<String>,
    pub created_at: String,
}

#[derive(Deserialize)]
struct RelayMembersResponse {
    members: Vec<RelayMemberInfo>,
}

#[tauri::command]
pub async fn get_relay_members(state: State<'_, AppState>) -> Result<Vec<RelayMemberInfo>, String> {
    let request = build_authed_request(
        &state.http_client,
        Method::GET,
        "/api/relay/members",
        &state,
    )?;
    let response: RelayMembersResponse = send_json_request(request).await?;
    Ok(response.members)
}

#[tauri::command]
pub async fn get_my_relay_membership(
    state: State<'_, AppState>,
) -> Result<Option<RelayMemberInfo>, String> {
    let request = build_authed_request(
        &state.http_client,
        Method::GET,
        "/api/relay/members/me",
        &state,
    )?;

    let response = request
        .send()
        .await
        .map_err(|error| format!("request failed: {error}"))?;

    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }

    if !response.status().is_success() {
        return Err(crate::relay::relay_error_message(response).await);
    }

    response
        .json::<RelayMemberInfo>()
        .await
        .map(Some)
        .map_err(|error| format!("failed to parse response: {error}"))
}

fn normalize_relay_role(role: &str) -> Result<&str, String> {
    match role {
        "admin" | "member" => Ok(role),
        "owner" => Err("cannot assign owner role".into()),
        other => Err(format!("invalid relay role: {other}")),
    }
}

fn build_relay_member_event(
    kind: u16,
    pubkey: &str,
    role: Option<&str>,
) -> Result<EventBuilder, String> {
    if pubkey.len() != 64 || !pubkey.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("pubkey must be 64 hex characters".into());
    }

    let mut tags = vec![Tag::parse(["p", &pubkey.to_ascii_lowercase()])
        .map_err(|error| format!("invalid pubkey tag: {error}"))?];
    if let Some(role) = role {
        tags.push(
            Tag::parse(["role", role]).map_err(|error| format!("invalid role tag: {error}"))?,
        );
    }

    Ok(EventBuilder::new(Kind::Custom(kind), "").tags(tags))
}

#[tauri::command]
pub async fn add_relay_member(
    pubkey: String,
    role: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let role = normalize_relay_role(&role)?;
    let builder = build_relay_member_event(9030, &pubkey, Some(role))?;
    submit_event(builder, &state).await?;
    Ok(())
}

#[tauri::command]
pub async fn remove_relay_member(pubkey: String, state: State<'_, AppState>) -> Result<(), String> {
    let builder = build_relay_member_event(9031, &pubkey, None)?;
    submit_event(builder, &state).await?;
    Ok(())
}

#[tauri::command]
pub async fn change_relay_member_role(
    pubkey: String,
    role: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let role = normalize_relay_role(&role)?;
    let builder = build_relay_member_event(9032, &pubkey, Some(role))?;
    submit_event(builder, &state).await?;
    Ok(())
}
